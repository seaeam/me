import { readCampusGeometry } from './read-campus-geometry'
import type {
  RoadPose,
  Road,
  Footprint,
} from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { readFileSync } from 'node:fs'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { expect, it } from 'vitest'
import { junctionReservations } from '@/components/cqupt-campus/sim/traffic/junction-clearance'
import {
  bodiesMeet,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'

const vehicles: [string, number, number][] = [
  ['shuttle', 5.75, 1.38],
  ['van', 2.65, 1.12],
  ['car', 2.2, 1.02],
  ['cycle', 0.96, 0.35],
]

const lane = {
  length: 150,
  junctions: [{ key: 'crossing', distance: 50 }],
  at: (distance: number) => ({ x: distance - 50, y: 0, h: 0 }),
}

interface ApproachingVehicle {
  clock: number
  actor: { kind: string; path: typeof lane; cruise?: number }
  pose: RoadPose & { distance: number }
  size: Footprint
}

function approaching(kind: string, size: Footprint): ApproachingVehicle {
  const distance = 50 - 15 - size[0]

  return {
    clock: 0,
    actor: { kind, path: lane },
    pose: { ...lane.at(distance), distance, speed: 2 },
    size,
  }
}

it.each(vehicles)(
  '%s 在路口外等到出口能容下完整车身和跟车间距，再进入路口',
  (kind, length, width) => {
    const vehicle = approaching(kind, [length, width])

    const lead = {
      clock: 0,
      actor: { kind: 'car' },
      pose: { x: 0, y: 0, h: 0, speed: 0 },
      size: [2.2, 1.02] as const,
    }

    const reserve = junctionReservations([vehicle, lead], bodiesMeet)
    const enough = 7 + 2 * length + 1.5 + lead.size[0]

    lead.pose.x = enough - 0.25
    expect(reserve(vehicle, vehicle.pose)).toBe(lead)

    lead.pose.x = enough + 0.25
    expect(reserve(vehicle, vehicle.pose)).toBeNull()
  },
)

it.each(vehicles)(
  '%s 车尾驶过路口远端后才释放横向通行权',
  (kind, length, width) => {
    const owner = approaching(kind, [length, width])
    const cross = approaching('car', [2.2, 1.02])

    const crossing = {
      ...lane,
      at: (distance: number) => ({ x: 0, y: distance - 50, h: Math.PI / 2 }),
    }

    cross.actor.path = crossing
    cross.pose = { ...cross.pose, ...crossing.at(cross.pose.distance) }

    const reserve = junctionReservations([owner, cross], bodiesMeet)
    const clear = 50 + 7 + length

    expect(reserve(owner, owner.pose)).toBeNull()
    owner.pose = { ...lane.at(clear - 0.1), distance: clear - 0.1, speed: 2 }
    expect(reserve(cross, cross.pose)).toBe(owner)

    owner.pose = { ...lane.at(clear + 0.1), distance: clear + 0.1, speed: 2 }
    expect(reserve(cross, cross.pose)).toBeNull()
  },
)

it.each(vehicles)(
  '%s 通过路口时，出口旁停在车身范围外的车不会导致停车',
  (kind, length, width) => {
    const through = {
      id: 'through',
      name: '',
      english: '',
      mobile: true,
      kind,
      path: lane,
      pose(t: number) {
        const distance = 15 + 3 * t

        return { ...lane.at(distance), distance, speed: 3, activity: 'driving' }
      },
    }

    const parked = {
      id: 'parked',
      name: '',
      english: '',
      mobile: true,
      kind: 'car',
      pose: () => ({ x: 7 + length, y: width + 1.12, h: 0, speed: 0 }),
    }

    const sim = trafficController([through, parked])

    for (let tick = 0; tick <= 200; tick++) {
      const time = tick / 10
      const [moving, stationary] = sim.at(time)

      expect(moving.speed).toBe(3)
      expect(moving.x).toBeCloseTo(through.pose(time).x)
      expect(bodiesMeet(moving, [length, width], stationary, [2.2, 1.02])).toBe(
        false,
      )
    }
  },
)

it('横向车辆已在停车线等候，后到的同向车不能跟着前车一直占用路口', () => {
  const first = approaching('car', [2.2, 1.02])
  const second = approaching('car', [2.2, 1.02])
  const across = approaching('shuttle', [5.75, 1.38])

  across.actor.path = {
    ...lane,
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }
  Object.assign(across.pose, across.actor.path.at(across.pose.distance))

  const reserve = junctionReservations([first, second, across], bodiesMeet)

  expect(reserve(first, first.pose)).toBeNull()
  Object.assign(first.pose, lane.at(48), { distance: 48 })
  expect(reserve(across, across.pose)).toBe(first)
  Object.assign(first.pose, lane.at(70), { distance: 70 })
  expect(reserve(second, second.pose)).toBe(across)
  expect(reserve(across, across.pose)).toBeNull()
  Object.assign(across.pose, across.actor.path.at(75), { distance: 75 })
  expect(reserve(second, second.pose)).toBeNull()
})

it('相邻路口需一并取得通行空间，但车尾离开第一个路口后横向车可以通过', () => {
  const bus = approaching('shuttle', [5.75, 1.38])

  bus.actor.path = {
    ...lane,
    junctions: [lane.junctions[0], { key: 'second', distance: 74 }],
  }

  const crossing = approaching('car', [2.2, 1.02])

  crossing.actor.path = {
    ...lane,
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }
  Object.assign(crossing.pose, crossing.actor.path.at(crossing.pose.distance))

  const reserve = junctionReservations([bus, crossing], bodiesMeet)

  expect(reserve(bus, bus.pose)).toBeNull()
  Object.assign(bus.pose, lane.at(62), { distance: 62 })
  expect(reserve(crossing, crossing.pose)).toBe(bus)
  Object.assign(bus.pose, lane.at(64), { distance: 64 })
  expect(reserve(bus, bus.pose)).toBeNull()
  expect(reserve(crossing, crossing.pose)).toBeNull()
})

it('先到的横向车出口仍被堵住时，给有出口空间的另一方向放行', () => {
  const first = approaching('car', [2.2, 1.02])
  const next = approaching('car', [2.2, 1.02])
  const across = approaching('shuttle', [5.75, 1.38])

  const cross = {
    ...lane,
    at: (d: number) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }

  across.actor.path = cross
  Object.assign(across.pose, cross.at(across.pose.distance))

  const stopped = {
    clock: 0,
    actor: { kind: 'car' },
    size: [2.2, 1.02] as const,
    pose: { ...cross.at(65), speed: 0 },
  }

  const reserve = junctionReservations(
    [first, next, across, stopped],
    bodiesMeet,
  )

  expect(reserve(first, first.pose)).toBeNull()
  Object.assign(first.pose, lane.at(48), { distance: 48 })
  expect(reserve(across, across.pose)).toBe(first)
  Object.assign(first.pose, lane.at(75), { distance: 75 })
  expect(reserve(next, next.pose)).toBeNull()
  Object.assign(next.pose, lane.at(75), { distance: 75 })
  expect(reserve(across, across.pose)).toBe(stopped)
  Object.assign(stopped.pose, cross.at(90))
  expect(reserve(across, across.pose)).toBeNull()
})

it.each(vehicles)(
  '%s 到达路口时出口车队仍在缓慢挪动，先留出过街空间，车队驶离后再通过',
  (kind, halfLength) => {
    const first = {
      id: 'approach',
      name: '',
      english: '',
      mobile: true,
      kind,
      path: lane,
      pose(t: number) {
        const distance = 15 + 4 * t

        return { ...lane.at(distance), distance, speed: 4, activity: 'driving' }
      },
    }

    const queue = {
      id: 'downstream',
      name: '',
      english: '',
      mobile: true,
      kind: 'car',
      path: lane,
      pose(t: number) {
        const distance = 57 + Math.min(t, 16) * 0.2 + Math.max(0, t - 16) * 4

        return {
          ...lane.at(distance),
          distance,
          speed: t < 16 ? 0.2 : 4,
          activity: 'driving',
        }
      },
    }

    const walker = {
      id: 'crosswalk',
      name: '',
      english: '',
      mobile: true,
      kind: 'student',
      pose(t: number) {
        return {
          x: -4,
          y: t * 1.3 - 8,
          h: Math.PI / 2,
          speed: 1.3,
          activity: 'walking',
        }
      },
    }

    const sim = trafficController([first, queue, walker])
    let waited = false

    for (let tick = 0; tick <= 700; tick++) {
      const t = tick * 0.05
      const [vehicle, , student] = sim.at(t)

      expect(student.y).toBeCloseTo(walker.pose(t).y)
      if (t <= 10) {
        expect(vehicle.x + halfLength).toBeLessThanOrEqual(-15)
        waited ||= vehicle.speed === 0
      }
      if (tick === 700) expect(vehicle.x - halfLength).toBeGreaterThan(7)
    }

    expect(waited).toBe(true)
  },
)

it('出口将有校车停站时预留上下客的空间，车已通过的站点不再影响后来车辆', async () => {
  const { throughService } =
    await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

  const road = { ...lane, stations: [{ along: 63, number: 1 }] }
  const service = throughService(road, road, 5, 7)
  const time = service.runs[0].timeAt(49)

  const bus = {
    clock: time,
    actor: { kind: 'shuttle', path: road, pose: service },
    pose: service(time),

    size: [5.75, 1.38] as const,
  }

  const car = approaching('car', [2.2, 1.02])

  car.actor.path = road
  car.actor.cruise = 4

  const reserve = junctionReservations([car, bus], bodiesMeet)

  expect(bus.pose.speed).toBeGreaterThan(4)
  expect(bus.pose.nextStopAlong).toBe(63)
  expect(reserve(car, car.pose)).toBe(bus)

  car.actor.cruise = 1
  expect(reserve(car, car.pose)).toBeNull()

  car.actor.cruise = 4
  bus.clock = service.runs[0].timeAt(81)
  bus.pose = service(bus.clock)
  expect(reserve(car, car.pose)).toBeNull()
})

it('校车为下游出口减速停在线前时，横向车辆仍能通过第一个路口', () => {
  const bus = approaching('shuttle', [5.75, 1.38])
  const cross = approaching('car', [2.2, 1.02])

  bus.actor.path = {
    ...lane,
    junctions: [...lane.junctions, { key: 'downstream', distance: 74 }],
  }
  cross.actor.path = {
    ...lane,
    at: (s) => ({ x: 0, y: s - 50, h: Math.PI / 2 }),
  }
  Object.assign(cross.pose, cross.actor.path.at(cross.pose.distance))

  const stopped = {
    clock: 0,
    actor: { kind: 'car' },
    pose: { ...lane.at(88), speed: 0 },
    size: [2.2, 1.02] as const,
  }

  const reserve = junctionReservations([bus, cross, stopped], bodiesMeet)
  const line = bus.pose.distance

  Object.assign(bus.pose, lane.at(line - 0.21), { distance: line - 0.21 })

  const next = { ...bus.pose, ...lane.at(line + 0.1), distance: line + 0.1 }
  const pace: { limit: number; blocker?: unknown } = { limit: 4 }

  reserve(bus, next, pace)
  expect(pace.blocker).toBe(stopped)
  expect(pace.limit).toBe(0)
  expect(reserve(cross, cross.pose)).toBeNull()
})

it('出口处有车倒车让行时等它实际腾出空间，同一辆车正常向前驶离时可通行', () => {
  const car = approaching('car', [2.2, 1.02])
  const lead = approaching('car', [2.2, 1.02])

  Object.assign(lead.pose, lane.at(61), { distance: 61, speed: 1.5 })

  const reserve = junctionReservations([car, lead], bodiesMeet)

  lead.pose.activity = 'givingWay'
  expect(reserve(car, car.pose)).toBe(lead)
  lead.pose.activity = 'driving'
  expect(reserve(car, car.pose)).toBeNull()
})

it('同一入口后到的直行自行车应让前方已在线内的转弯汽车先过', async () => {
  const { campusDrives } =
    await import('@/components/cqupt-campus/sim/traffic/road-network')

  const [start, middle, finish]: [number, number][] = [
    [0, -60],
    [0, 0],
    [0, 60],
  ]

  const turn: [number, number] = [60, 0]

  const network = campusDrives(
    [
      {
        id: 'main',
        kind: 'road',
        use: 'service',
        points: [start, middle, finish],
      },
      { id: 'turn', kind: 'road', use: 'service', points: [middle, turn] },
    ],
    [],
  )

  const lane = network.lane([start, middle, finish])
  const bend = network.lane([start, middle, turn])

  const make = (kind: string, path: Road, size: Footprint, before: number) => {
    const distance = path.junctions![0].distance - before

    return {
      clock: 0,
      actor: { kind, path },
      pose: { ...path.at(distance), distance, speed: 2 },
      size,
    }
  }

  const lead = make('car', bend, [2.2, 1.02], 9)
  const rear = make('cycle', lane, [0.96, 0.35], 15.96)
  const reserve = junctionReservations([rear, lead], bodiesMeet)

  expect(reserve(rear, rear.pose)).toBe(lead)
  expect(reserve(lead, lead.pose)).toBeNull()

  const cleared = bend.junctions[0].distance + 12

  Object.assign(lead.pose, bend.at(cleared), { distance: cleared })
  expect(reserve(rear, rear.pose)).toBeNull()
})

it('另一条支路转来的校车即将在出口停站，后车须在路口外等到站位腾空', () => {
  const waiting = approaching('shuttle', [5.75, 1.38])

  waiting.actor.cruise = 5.5

  const turning = {
    length: 150,
    at(d: number) {
      return d < 50
        ? { x: 0, y: d - 50, h: Math.PI / 2 }
        : { x: d - 50, y: 0, h: 0 }
    },
  }

  const source = {
    size: [5.75, 1.38] as const,
    clock: 0,
    actor: {
      kind: 'shuttle',
      path: turning,
      pose: (t: number) => {
        const d = Math.min(66, 42 + t * 5.5)

        return {
          ...turning.at(d),
          distance: d,
          road: turning,
          speed: d === 66 ? 0 : 5.5,
          nextStopAlong: 66,
          timetable: {
            start: 0,
            end: 100,
            road: turning,
            dwell: 7,
            stops: [],
            timeAt: (d: number) => d / 5.5,
          },
        }
      },
    },
  }

  const arriving = { ...source, pose: source.actor.pose(0) as RoadPose }

  const reserve = junctionReservations([waiting, arriving], bodiesMeet)

  expect(reserve(waiting, waiting.pose)).toBe(arriving)
  arriving.pose = { ...turning.at(81), road: turning, distance: 81, speed: 5.5 }
  expect(reserve(waiting, waiting.pose)).toBeNull()
})

function campusFleet(seed: string) {
  const campus = makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
    seed,
  )

  return makeTraffic(campus)
}

it.each<[string, [string, number, number][]]>([
  [
    'winter',
    [
      ['car-30', 110.14, 4.85],
      ['car-77', 460.18, 2.72],
      ['shuttle-5', 106.67, 5.5],
    ],
  ],
  [
    'spring',
    [
      ['car-19', 153.5, 5.2],
      ['car-40', 305.44, 3.41],
    ],
  ],
])('%s 路口恢复后已进弯的车先清空，交汇车辆相继通过', (seed, seeds) => {
  // Measured chainages and speeds at the start of the 09:30 campus replay.
  const fleet = campusFleet(seed)

  const actors = seeds.map(([id, start, speed]) => {
    const { kind, path } = fleet.find((a) => a.id === id)!

    return {
      id,
      name: '',
      english: '',
      mobile: true,
      kind,
      path,
      pose(t: number) {
        const distance = start + t * speed

        return { ...path!.at(distance), distance, speed, activity: 'driving' }
      },
    }
  })

  const sizes = actors.map<Footprint>((a) =>
    a.kind === 'shuttle' ? [5.75, 1.38] : [2.2, 1.02],
  )

  const sim = trafficController(actors)
  const start = sim.at(0, 9.5)
  const travelled = actors.map(() => 0)

  for (let tick = 1; tick <= 300; tick++) {
    const time = tick / 20
    const poses = sim.at(time, 9.5 + time / 15)

    for (const [j, p] of poses.entries()) {
      for (let k = 0; k < j; k++)
        expect(bodiesMeet(p, sizes[j], poses[k], sizes[k])).toBe(false)

      travelled[j] = Math.max(
        travelled[j],
        Math.hypot(p.x - start[j].x, p.y - start[j].y),
      )
    }
  }

  for (const metres of travelled) expect(metres).toBeGreaterThan(10)
})

it('相邻路口开场时，小车先让已进入下一路口的校车通过', () => {
  const fleet = campusFleet('winter-1')

  const indices = ['car-60', 'shuttle-3'].map((id) =>
    fleet.findIndex((a) => a.id === id),
  )

  const sim = trafficController(fleet)
  const start = sim.at(0, 9.5)
  const moved = [0, 0]

  for (let tick = 1; tick <= 100; tick++) {
    const time = tick / 5
    const poses = sim.at(time, 9.5 + time / 15)
    const [car, bus] = indices.map((i) => poses[i])

    expect(bodiesMeet(car, [2.2, 1.02], bus, [5.75, 1.38])).toBe(false)
    for (const [j, i] of indices.entries())
      moved[j] = Math.max(
        moved[j],
        Math.hypot(poses[i].x - start[i].x, poses[i].y - start[i].y),
      )
  }

  for (const distance of moved) expect(distance).toBeGreaterThan(10)
})
