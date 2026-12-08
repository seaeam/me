import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import type { CampusRoad } from '@/components/cqupt-campus/kernel/model-types'
import { requiredFixture } from './required-fixture'
import { actorLabels } from './traffic-fixture'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { expect, it } from 'vitest'
import {
  roadCars,
  throughService,
} from '@/components/cqupt-campus/sim/traffic/motor-traffic'
import { CampusPath as Path } from '@/components/cqupt-campus/sim/traffic/campus-path'
import { admits, canDepart } from '@/components/cqupt-campus/sim/attendance'
import { campusDrives } from '@/components/cqupt-campus/sim/traffic/road-network'
import {
  bodiesMeet,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'

it.each([0.01, 0.99])(
  '校车按公布时段开收班，不受晚间客流系数 %s 影响',
  (rank) => {
    const bus = { kind: 'shuttle', service: { rank } }

    expect(admits(bus, 7 + 29 / 60)).toBe(false)
    expect(admits(bus, 7.5)).toBe(true)
    expect(admits(bus, 21 + 59 / 60)).toBe(true)
    expect(admits(bus, 22)).toBe(false)
  },
)

it.each([
  ['校车', 5.5, 7, 100],
  ['配送车', 4, 12, 100],
  ['短站距校车', 5.5, 7, 18],
])(
  '%s 中途停靠前减速、停稳后起步，两端校门连续通行',
  (_, cruise, dwell, length) => {
    const lane = (direction: number) => ({
      length,
      at: (d: number) => ({
        x: direction * d,
        y: direction,
        h: direction === 1 ? 0 : Math.PI,
      }),
    })

    const pose = throughService(lane(1), lane(-1), cruise, dwell)
    const dt = 0.05
    let previous = pose(0)

    const arrivals = [],
      departures = []

    let lastArrival

    for (let i = 1; i <= 4400; i++) {
      const current = pose(i * dt)

      if (!previous.hidden && !current.hidden) {
        const change = (current.speed - previous.speed) / dt

        expect(change).toBeGreaterThanOrEqual(-2.501)
        expect(change).toBeLessThanOrEqual(1.601)
        expect(current.roadAlong! - previous.roadAlong!).toBeCloseTo(
          ((previous.speed + current.speed) * dt) / 2,
          2,
        )
        if (current.waiting && !previous.waiting) {
          expect(current.speed).toBe(0)
          arrivals.push(current.atStopNumber)
          lastArrival = i * dt
        }
        if (!current.waiting && previous.waiting) {
          expect(i * dt - requiredFixture(lastArrival)).toBeCloseTo(dwell, 1)
          departures.push(previous.atStopNumber)
        }
      }
      if (current.hidden && !previous.hidden && previous.inbound) {
        expect(previous.speed).toBeGreaterThan(0)
        break
      }

      previous = current
    }

    expect(arrivals).toEqual([1, 2, 1, 2])
    expect(departures).toEqual(arrivals)
  },
)

it.each([
  ['全程含两次停站和加减速，避免发出赶不及收班的车', 0, 53, true],
  ['车尾段已经过完两站，仍可在收班前到达', 38, 3, false],
])('%s', async (_, offset, available, hidden) => {
  const lane = { length: 100, at: (x: number) => ({ x, y: 0, h: 0 }) }
  const trip = throughService(lane, lane, 4, 5)

  const shuttle = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    service: { rank: 0.99 },
    cruise: 4,
    entryClock: -offset,
    path: lane,
    pose: (t: number) => trip(t + offset),
  }

  const [vehicle] = trafficController([shuttle]).at(0, 22 - available / 15)

  expect(Boolean(vehicle.hidden)).toBe(hidden)
})

it.each(['shuttle', 'van'])(
  '%s 晚班驶出的一端就是次日返程发车的一端',
  async (kind) => {
    const outbound = { length: 200, at: (x: number) => ({ x, y: 1.45, h: 0 }) }

    const inbound = {
      length: 200,
      at: (d: number) => ({ x: 200 - d, y: -1.45, h: Math.PI }),
    }

    const trip = throughService(outbound, inbound, 5, 7)
    const shift = trip.runs[0].end - 1

    const actor = {
      ...actorLabels,
      id: kind,
      kind,
      cruise: 5,
      service: { rank: 0.01 },
      path: outbound,
      entryClock: -shift,
      pose: (t: number) => trip(t + shift),
    }

    const sim = trafficController([actor])
    let stopped = false

    for (let i = 0; i < 2500; i++) {
      const t = i * 0.1,
        hour = (20.75 + t / 15) % 24

      const [p] = sim.at(t, hour)

      if (p.activity === 'offDuty') stopped = true
      if (stopped && hour < 15 && !p.hidden) {
        expect(p.inbound).toBe(true)
        expect(p.x).toBeGreaterThan(198)

        return
      }
    }

    throw Error('未见次日返程发车')
  },
)

it.each([
  ['car', 4.5, 0],
  ['shuttle', 5.5, 7],
  ['van', 4, 12],
  ['cycle', 3.8, 0],
])(
  '%s 入急弯前减速，弯中控制横向加速度，回到直道后逐步提速',
  (kind, cruise, dwell) => {
    const points: Coordinate[] = [
      [0, 0],
      [35, 0],
      [35, 45],
    ]

    const lane = Object.assign(new Path(points, 4), { stations: [] })

    const back = Object.assign(new Path([...points].reverse(), 4), {
      stations: [],
    })

    let trip

    if (kind === 'car') {
      let actor: {
        entryClock?: number
        pose: ReturnType<typeof throughService> | ((t: number) => CampusPose)
      }

      roadCars(
        { paths: [lane], metres: 60 },
        (_, _path, pose) => (actor = { entryClock: 0, pose }),
      )
      trip = (t: number) => actor.pose(actor.entryClock! + t)
    } else {
      trip = throughService(lane, back, cruise, dwell)
    }

    const dt = 0.04
    let p = trip(0)

    const before = [],
      turning = [],
      after = []

    for (let i = 1; i <= 2000 && p.distance! < 56; i++) {
      const q = trip(i * dt)
      const accel = (q.speed - p.speed) / dt

      expect(accel).toBeGreaterThanOrEqual(-2.501)
      expect(accel).toBeLessThanOrEqual(1.601)
      expect(q.distance! - p.distance!).toBeCloseTo(
        ((q.speed + p.speed) * dt) / 2,
        2,
      )
      if (q.distance! > 30 && q.distance! < 31) before.push(q.speed)
      if (q.h > 0.1 && q.h < 1.45) turning.push(q.speed ** 2 / 4)
      if (q.distance! > 40 && q.distance! < 42) after.push(q.speed)

      p = q
    }

    expect(p.distance).toBeGreaterThanOrEqual(56)
    expect(Math.min(...before)).toBeLessThan(cruise - 0.2)
    expect(Math.max(...turning)).toBeLessThanOrEqual(2)
    expect(Math.max(...after)).toBeGreaterThan(Math.sqrt(2 * 4))
    expect(p.speed).toBeCloseTo(cruise)
  },
)

function meetingOnBend(kind: string, sideRoad = false) {
  const points: Coordinate[] = [
    [-55, 0],
    [0, 0],
    [55, 16],
  ]

  const roads: CampusRoad[] = [
    { kind: 'road' as const, id: 'road', use: 'service', points },
  ]

  if (sideRoad)
    roads.push({
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [0, 0],
        [0, 40],
      ],
    })

  const network = campusDrives(roads, [])

  const vehicles = [points, [...points].reverse()].map((vertices, i) => {
    const path = network.lane(vertices)

    return {
      ...actorLabels,
      kind,
      id: kind + i,
      path,
      pose(t: number) {
        const distance = t * 4 + (i ? 0 : 3)

        return {
          ...path.at(distance),
          distance,
          speed: 4,
          hidden: distance > path.length,
          activity: 'driving',
        }
      },
    }
  })

  return trafficController(vehicles)
}

it('两辆对向校车进窄弯之前留出会车空间，双方连续通过且车身始终分开', () => {
  const simulation = meetingOnBend('shuttle')
  let yielded = false

  for (let i = 0; i < 400; i++) {
    const [a, b] = simulation.at(i * 0.15)

    if (a.hidden && b.hidden) {
      expect(yielded).toBe(true)

      return
    }
    if (a.hidden || b.hidden) continue

    expect(bodiesMeet(a, [5.75, 1.38], b, [5.75, 1.38])).toBe(false)
    if (a.activity === 'yielding' || b.activity === 'yielding') yielded = true
  }

  throw Error('对向校车未能全部通过窄弯')
})

it.each([
  ['普通弯道', false],
  ['带支路的弯道', true],
])(
  '%s上两辆小汽车的车身有会车余量时，双方各自沿右侧车道通过',
  (_, sideRoad) => {
    const simulation = meetingOnBend('car', sideRoad)

    for (let i = 0; i <= 200; i++) {
      for (const p of simulation.at(i * 0.15))
        if (!p.hidden) expect(p.speed).toBeCloseTo(4)
    }
  },
)

it('校外候场的小汽车分批驶入同一校门，另一处校门可以同时放行', () => {
  const trips: Coordinate[] = [
    [0, 1],
    [0, 2.5],
    [40, 2.5],
  ]

  const cars = trips.map(([y, departure], i) => {
    const path = { length: 80, at: (x: number) => ({ x, y, h: 0 }) }

    return {
      ...actorLabels,
      kind: 'car',
      id: 'car' + i,
      path,
      cruise: 6,
      service: { rank: 0.1 },
      pose(t: number) {
        const hidden = t < departure
        const distance = hidden ? path.length : (t - departure) * 6

        return { ...path.at(distance), hidden, distance, speed: hidden ? 0 : 6 }
      },
    }
  })

  const simulation = trafficController(cars)
  const admitted = new Map<number, number>()

  for (let tick = 0; tick <= 120; tick++) {
    const time = tick * 0.05

    for (const [i, p] of simulation.at(time).entries()) {
      if (!p.hidden && !admitted.has(i)) admitted.set(i, time)
    }
  }

  expect(admitted.get(1)! - admitted.get(0)!).toBeGreaterThanOrEqual(2.5 - 1e-8)
  expect(admitted.get(2)).toBeCloseTo(2.5, 1)
})

it('长车在停车线排队时暂缓向同一路口放行新车，未经过该路口的车照常入校', () => {
  const lane = (key: string, y: number) => ({
    length: 100,
    junctions: [{ key, distance: 60 }],
    at: (distance: number) => ({ x: distance, y, h: 0 }),
  })

  const entering = (id: string, path: ReturnType<typeof lane>) => ({
    ...actorLabels,
    id,
    kind: 'car',
    path,
    service: { rank: 0.1 },
    cruise: 5,
    pose(t: number) {
      const distance = Math.max(0, (t - 1) * 5)

      return { ...path.at(distance), distance, speed: 5, hidden: t < 1 }
    },
  })

  const street = lane('main', 0)

  const busLane = {
    ...street,
    at: (d: number) => ({ x: 60, y: d - 60, h: Math.PI / 2 }),
  }

  const bus = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    path: busLane,
    pose(t: number) {
      const distance = 60 - 20.75 + Math.max(0, t - 5) * 4

      return {
        ...busLane.at(distance),
        distance,
        speed: t < 5 ? 0 : 4,
        waitingFor: t < 5 ? 'crossing-walker' : undefined,
      }
    },
  }

  const sim = trafficController([
    bus,
    entering('main-entrance', street),
    entering('other-entrance', lane('other', 40)),
  ])

  const [, queued, other] = sim.at(2, 10)

  expect(queued.hidden).toBe(true)
  expect(other.hidden).toBe(false)

  const after = sim.at(6, 10 + 4 / 15)

  expect(after[1].hidden).toBe(false)
})

it.each([
  ['两辆来车同时占用交叉口，门外车辆延后发车', [33, 20], true, false],
  ['两辆来车依次清空交叉口，门外车辆照常发车', [37, 9], false, false],
  ['来车尚在上一处路口时，提前识别下游的汇入车流', [33, 20], true, true],
])('%s', (_, starts, defer, upstream) => {
  const road = {
    length: 150,
    junctions: [{ key: 'crossing', distance: 44 }],
    at: (x: number) => ({ x, y: 0, h: 0 }),
  }

  const junctions = [{ key: 'crossing', distance: 64 }]

  if (upstream) junctions.unshift({ key: 'upstream', distance: 42 })

  const cross = {
    ...road,
    junctions,
    at: (d: number) => ({ x: 44, y: d - 64, h: Math.PI / 2 }),
  }

  const entering = {
    ...actorLabels,
    kind: 'car',
    id: 'entering',
    path: road,
    cruise: 5,
    service: { rank: 0.1 },
    pose(t: number) {
      const distance = Math.max(0, (t - 1) * 5)

      return { ...road.at(distance), distance, speed: 5, hidden: t < 1 }
    },
  }

  const traffic = starts.map((start, i) => ({
    ...actorLabels,
    id: 'cross' + i,
    kind: 'car',
    path: cross,
    cruise: 5,
    pose(t: number) {
      const distance = start + t * 5

      return { ...cross.at(distance), distance, speed: 5 }
    },
  }))

  const sim = trafficController([...traffic, entering])
  const arrival = sim.at(1.2, 10)

  expect(arrival.slice(0, 2).every((p) => p.speed === 5)).toBe(true)
  expect(arrival[2].hidden).toBe(defer)
  expect(sim.at(12, 10 + 10.8 / 15)[2].hidden).toBe(false)
})

it('多个校门同一时刻汇入一个路口时，每放行一辆就更新剩余空间', () => {
  const cars = [0, Math.PI / 2, Math.PI].map((h, i) => {
    const path = {
      length: 120,
      junctions: [{ key: 'shared', distance: 45 }],
      at: (d: number) => ({
        x: (d - 45) * Math.cos(h),
        y: (d - 45) * Math.sin(h),
        h,
      }),
    }

    return {
      ...actorLabels,
      id: 'gate-' + i,
      kind: 'car',
      path,
      cruise: 5,
      service: { rank: 0.1 },
      pose(t: number) {
        const distance = Math.max(0, (t - 1) * 5)

        return { ...path.at(distance), distance, speed: 5, hidden: t < 1 }
      },
    }
  })

  const sim = trafficController(cars)
  const arrivals = sim.at(1.05, 10)

  expect(arrivals.map((p) => p.hidden)).toEqual([false, false, true])
  expect(sim.at(20, 10 + 18.95 / 15)[2].hidden).toBe(false)
})

it('从同一校门进出时分别在入校和出校里程预留路口', () => {
  const points: Coordinate[] = [
    [0, 0],
    [25, 0],
    [25, 40],
    [65, 40],
    [65, 0],
    [25, 0],
    [0, 0],
  ]

  const network = campusDrives(
    [{ kind: 'road' as const, id: 'road', use: 'service', points }],
    [],
  )

  const lane = network.lane(points)
  const visits = lane.junctions.filter((g) => g.key === '25,0')

  expect(visits).toHaveLength(2)
  expect(visits[0].distance).toBeLessThan(35)
  expect(visits[1].distance).toBeGreaterThan(lane.length - 35)
  expect(lane.conflicts.map((g) => g.distance)).toEqual(
    lane.conflicts.map((g) => g.distance).sort((a, b) => a - b),
  )
})

it('直路上的支路口被相邻的转弯圆弧覆盖时仍排在弯心之前', () => {
  const points: Coordinate[] = [
    [0, 0],
    [19.8, 0],
    [20, 0],
    [20, 40],
  ]

  const network = campusDrives(
    [
      { kind: 'road' as const, id: 'road', use: 'service', points },
      {
        kind: 'road' as const,
        id: 'road',
        use: 'service',
        points: [
          [19.8, 0],
          [19.8, -20],
        ],
      },
    ],
    [],
  )

  for (const shuttle of [false, true]) {
    const lane = network.lane(points, shuttle)
    const [approach, turn] = lane.conflicts

    expect(approach.key).toBe('19.8,0')
    expect(approach.distance).toBeLessThan(turn.distance)
  }
})

it('末班校车以最后一个公布站点的关门时刻判断能否发车，并计入下一程的停站', () => {
  const road = {
    length: 250,
    at: (x: number) => ({ x, y: 0, h: 0 }),
    stations: [
      { along: 25, number: 1 },
      { along: 80, number: 2 },
    ],
    junctions: [],
  }

  const trip = throughService(road, road, 5, 7)

  const bus = {
    kind: 'shuttle',
    lineNumber: 3,
    cruise: 5,
    service: { rank: 0 },
    path: road,
    entryClock: -37.5,
  }

  for (const start of [0, trip.runs[0].end + 1]) {
    const pose = trip(start)
    const run = trip.runs[Number(Boolean(start))]
    const untilDoorsClose = run.stops.at(-1)!.arrival - run.start + 7
    const latest = 22 - untilDoorsClose / 15

    expect(canDepart(bus, latest - 0.01, pose)).toBe(true)
    expect(canDepart(bus, latest + 0.01, pose)).toBe(false)
  }
})

it('两趟车走同一停车车道时只测量一次弯道，分别保留班次时钟', () => {
  let samples = 0

  const lane = {
    length: 100,
    stations: [{ along: 50, number: 1 }],
    at(x: number) {
      samples++

      return { x, y: 0, h: x / 100 }
    },
  }

  const trip = throughService(lane, lane, 4, 18)

  expect(samples).toBeLessThanOrEqual(255)

  const [out, back] = trip.runs

  expect(back.start).toBeGreaterThan(out.end)
  expect(back.timeAt(70)).toBeCloseTo(out.timeAt(70), 8)
  expect(trip(back.start + 3).roadAlong).toBeCloseTo(
    trip(out.start + 3).roadAlong!,
    8,
  )
})
