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
  actor: { kind: string; path: Road; cruise?: number }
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

it('有进出路段的路口，车头还在路口外十多米时可继续接近停车线', () => {
  const first = approaching('car', [2.2, 1.02])
  const cross = approaching('car', [2.2, 1.02])

  const mapped = (entry: string) => [
    { key: 'crossing', distance: 50, entry, movement: entry + '>exit' },
  ]

  first.actor.path = { ...lane, junctions: mapped('west') }
  cross.actor.path = {
    ...lane,
    junctions: mapped('south'),
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }

  const reserve = junctionReservations([first, cross], bodiesMeet)

  Object.assign(first.pose, lane.at(48), { distance: 48 })
  expect(reserve(first, first.pose)).toBeNull()
  Object.assign(cross.pose, cross.actor.path.at(34), { distance: 34 })
  expect(reserve(cross, cross.pose)).toBeNull()
  Object.assign(cross.pose, cross.actor.path.at(43), { distance: 43 })
  expect(reserve(cross, cross.pose)).toBe(first)
})

it('信科路弯道的对向停车线要留出校车前角扫过的整段距离', async () => {
  const { approachDistance } =
    await import('@/components/cqupt-campus/sim/traffic/junction-clearance')

  const fleet = campusFleet('ridge')
  const car = fleet.find((a) => a.id === 'car-17')!.path!
  const shuttle = fleet.find((a) => a.id === 'shuttle-1')!

  const inbound = Array.from({ length: 900 }, (_, i) =>
    shuttle.pose(i / 2),
  ).find((p) => p.inbound && p.road)!.road!

  const turn = inbound.junctions!.find(
    (g) => g.distance < 70 && car.junctions!.some((c) => c.key === g.key),
  )!

  const gate = car.junctions!.find((c) => c.key === turn.key)!
  const stop = car.at(gate.distance - approachDistance(2.2, gate))

  for (let d = -8; d <= 12; d += 0.15)
    expect(
      bodiesMeet(
        stop,
        [2.2, 1.02],
        inbound.at(turn.distance + d),
        [5.75, 1.38],
      ),
    ).toBe(false)
})

it('恢复到信科路口内的两辆车协商倒车后，原有预约不能让两车反复进退', () => {
  const pair = campusFleet('ridge').filter((a) =>
    ['shuttle-5', 'car-70', 'car-18'].includes(a.id),
  )

  // This tests the three original trips irrespective of daily dispatch.
  for (const a of pair) if (a.kind === 'car') a.service = { rank: 0.1 }

  const sim = trafficController(pair)
  const first = sim.at(0)

  expect(first.every((p) => !p.hidden)).toBe(true)

  const end = sim.at(32)

  for (const [i, p] of end.entries())
    expect(Math.hypot(p.x - first[i].x, p.y - first[i].y)).toBeGreaterThan(15)
})

it('有明确走向的交叉路口，前车已越过相交车道时不占用整段出口', () => {
  const owner = approaching('car', [2.2, 1.02])
  const cross = approaching('car', [2.2, 1.02])

  owner.actor.path = {
    ...lane,
    junctions: [
      { key: 'crossing', distance: 50, entry: 'west', movement: 'west>east' },
    ],
  }
  cross.actor.path = {
    ...lane,
    junctions: [
      {
        key: 'crossing',
        distance: 50,
        entry: 'south',
        movement: 'south>north',
      },
    ],
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }

  const reserve = junctionReservations([owner, cross], bodiesMeet)

  Object.assign(owner.pose, lane.at(52), { distance: 52 })
  Object.assign(cross.pose, cross.actor.path.at(41), { distance: 41 })
  expect(reserve(owner, owner.pose)).toBeNull()
  expect(reserve(cross, cross.pose)).toBe(owner)
  Object.assign(owner.pose, lane.at(56), { distance: 56 })
  expect(reserve(cross, cross.pose)).toBeNull()
})

it('多车互等时，停在另一条引道上的预约车让出空闲路口', () => {
  const owner = approaching('car', [2.2, 1.02])
  const cross = approaching('shuttle', [5.75, 1.38])

  cross.actor.path = {
    ...lane,
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }
  Object.assign(cross.pose, cross.actor.path.at(cross.pose.distance))

  const reserve = junctionReservations(
    [owner, cross],
    bodiesMeet,
    (a, b) => a === owner && b === cross,
  )

  expect(reserve(owner, owner.pose)).toBeNull()
  owner.pose.speed = 0
  owner.pose.waitingFor = 'downstream'
  expect(reserve(cross, cross.pose)).toBeNull()
})

it('校车在后方申请的转弯预约不会逼同车道的头车倒车', () => {
  const bus = approaching('shuttle', [5.75, 1.38])
  const car = approaching('car', [2.2, 1.02])

  bus.actor.path = {
    ...lane,
    junctions: [
      { key: 'crossing', distance: 50, entry: 'stop', movement: 'stop>north' },
    ],
  }
  car.actor.path = {
    ...lane,
    junctions: [
      { key: 'crossing', distance: 50, entry: 'west', movement: 'west>east' },
    ],
  }
  Object.assign(bus.pose, lane.at(38), { distance: 38, speed: 0 })
  Object.assign(car.pose, lane.at(48), { distance: 48, speed: 0 })

  const reserve = junctionReservations([bus, car], bodiesMeet)

  expect(reserve(bus, bus.pose)).toBeNull()
  bus.pose.speed = 0.48
  expect(reserve(car, car.pose)).toBeNull()
  bus.pose.speed = 0
  bus.pose.waitingFor = 'car'
  expect(reserve(car, car.pose)).toBeNull()
})

it('一串缓弯不能把下游路口停车线推到五十米外', () => {
  const car = approaching('car', [2.2, 1.02])

  const road: Road = {
    ...lane,
    conflicts: [15, 30, 45, 60].map((distance, i) => ({
      distance,
      key: i === 3 ? 'crossing' : 'bend' + i,
      bend: i < 3,
      entry: 'west',
      movement: 'west>east',
    })),
  }

  const bus = approaching('shuttle', [5.75, 1.38])

  bus.actor.path = {
    ...lane,
    at: (d) => ({ x: 10, y: d - 50, h: Math.PI / 2 }),
  }
  Object.assign(bus.pose, bus.actor.path.at(50), { distance: 50 })

  const reserve = junctionReservations([bus, car], bodiesMeet)

  expect(reserve(bus, bus.pose)).toBeNull()

  const next = { ...lane.at(10), distance: 10, road, speed: 3 }

  expect(reserve(car, next)).toBeNull()
})

it('校车车尾已经离开冲突点，后来预约的横向车不能把校车拦在出口', () => {
  const bus = approaching('shuttle', [5.75, 1.38])
  const car = approaching('car', [2.2, 1.02])

  bus.actor.path = {
    ...lane,
    junctions: [
      { key: 'turn', distance: 50, entry: 'west', movement: 'west>east' },
    ],
  }
  car.actor.path = {
    ...lane,
    junctions: [
      { key: 'turn', distance: 50, entry: 'south', movement: 'south>north' },
    ],
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }
  Object.assign(bus.pose, lane.at(61), { distance: 61 })
  Object.assign(car.pose, car.actor.path.at(41), { distance: 41 })

  const reserve = junctionReservations([bus, car], bodiesMeet)

  expect(reserve(car, car.pose)).toBeNull()
  expect(reserve(bus, bus.pose)).toBeNull()
})

it('完整校园货车在校车离开出口后右转，开场连续排队低于 15 秒', () => {
  const actors = campusFleet('ridge')
  const sim = trafficController(actors)
  const i = actors.findIndex((a) => a.id === 'van-1')

  let longest = 0,
    streak = 0

  for (let tick = 0; tick <= 735; tick++) {
    const p = sim.at(tick * 0.15)[i]

    streak = p.waitingFor && p.speed <= 0.1 ? streak + 1 : 0
    longest = Math.max(longest, streak)
  }

  expect(longest * 0.15).toBeLessThan(15)
}, 30000)

it('同一引道的校车和小车地图顶点不同，也需在校车外摆范围外候车', async () => {
  const { approachDistance } =
    await import('@/components/cqupt-campus/sim/traffic/junction-clearance')

  const fleet = campusFleet('ridge')
  const car = fleet.find((a) => a.id === 'car-144')!.path!
  const coach = fleet.find((a) => a.id === 'shuttle-5')!

  const road = Array.from({ length: 160 }, (_, i) => coach.pose(i).road).find(
    (r) =>
      r?.junctions?.some(
        (g) => g.key.startsWith('-233.62') && g.entry?.startsWith('-276.25'),
      ),
  )!

  const gate = car.junctions!.find((g) => g.key.startsWith('-233.62'))!
  const turn = road.junctions!.find((g) => g.key === gate.key)!
  const stopped = car.at(gate.distance - approachDistance(2.2, gate))

  for (let d = -8; d <= 14; d += 0.2)
    expect(
      bodiesMeet(
        stopped,
        [2.2, 1.02],
        road.at(turn.distance + d),
        [5.75, 1.38],
      ),
    ).toBe(false)
})

it('不占用右转出口的车辆沿另一条路离开，检查交叉时只比较双方剩下的车道', () => {
  const through = approaching('car', [2.2, 1.02])
  const turn = approaching('car', [2.2, 1.02])

  through.actor.path = {
    ...lane,
    junctions: [
      { key: 'gate', distance: 50, entry: 'west', movement: 'west>east' },
    ],
  }
  turn.actor.path = {
    ...lane,
    junctions: [
      { key: 'gate', distance: 50, entry: 'north', movement: 'north>west' },
    ],
    at: (d) => ({ x: -5, y: d - 50, h: Math.PI / 2 }),
  }

  const reserve = junctionReservations([through, turn], bodiesMeet)

  Object.assign(through.pose, lane.at(49.8), { distance: 49.8 })
  Object.assign(turn.pose, turn.actor.path.at(41), { distance: 41 })
  expect(reserve(turn, turn.pose)).toBeNull()
  expect(reserve(through, through.pose)).toBeNull()
})

it('路口内的校车等站位腾空时，不能把车头所在的车道又给对向车再逼它倒车', () => {
  const bus = approaching('shuttle', [5.75, 1.38])
  const car = approaching('car', [2.2, 1.02])

  const crossing = {
    ...lane,
    junctions: [
      { key: 'merge', distance: 50, entry: 'east', movement: 'east>west' },
    ],
  }

  car.actor.path = crossing
  bus.actor.path = {
    ...lane,
    junctions: [
      { key: 'merge', distance: 50, entry: 'south', movement: 'south>north' },
    ],
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }
  Object.assign(bus.pose, bus.actor.path.at(45), {
    distance: 45,
    speed: 0,
    waitingFor: 'occupied',
  })
  Object.assign(car.pose, crossing.at(41), { distance: 41 })

  const reserve = junctionReservations([bus, car], bodiesMeet)

  expect(reserve(car, car.pose)).toBe(bus)
  bus.pose.hidden = true
  expect(reserve(car, car.pose)).toBeNull()
})

it('右转车到达车角交叠位置前，对向车即使刹车也已离开，两车可以同时通过', () => {
  const fleet = campusFleet('ridge')

  function rightTurn(id: string, offset: number, speed: number) {
    const path = fleet.find((a) => a.id === id)!.path!

    const gate = path.junctions!.find(
      (j) =>
        Math.hypot(path.at(j.distance).x + 275, path.at(j.distance).y + 695) <
        10,
    )!

    const distance = gate.distance + offset

    const t = approaching(
      id.split('-')[0],
      id.startsWith('van') ? [2.65, 1.12] : [2.2, 1.02],
    )

    t.actor.path = path
    t.actor.cruise = speed
    t.pose = { ...path.at(distance), distance, speed }

    return t
  }

  const car = rightTurn('car-178', -0.5, 4.5)
  const van = rightTurn('van-1', -9.5, 3.45)
  const reserve = junctionReservations([car, van], bodiesMeet)

  expect(reserve(car, car.pose)).toBeNull()
  car.pose.speed = 0.2
  expect(reserve(van, van.pose)).toBe(car)
  car.pose.speed = 4.5
  expect(reserve(van, van.pose)).toBeNull()
  expect(reserve(car, car.pose)).toBeNull()
})

it('刚越过预约线的货车被出口排队拦下，尚未到达交叠区就让其他方向先过', () => {
  const van = approaching('van', [2.65, 1.12])
  const other = approaching('car', [2.2, 1.02])

  van.actor.path = {
    ...lane,
    junctions: [
      { key: 'gate', distance: 50, entry: 'west', movement: 'west>east' },
    ],
  }
  other.actor.path = {
    ...lane,
    junctions: [
      { key: 'gate', distance: 50, entry: 'south', movement: 'south>north' },
    ],
    at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }),
  }
  Object.assign(van.pose, lane.at(41.68), { distance: 41.68 })
  Object.assign(other.pose, other.actor.path.at(41), { distance: 41 })

  const stopped = approaching('car', [2.2, 1.02])

  Object.assign(stopped.pose, lane.at(60), {
    distance: 60,
    speed: 0,
    hidden: true,
  })

  const reserve = junctionReservations([van, stopped, other], bodiesMeet)

  expect(reserve(van, van.pose)).toBeNull()
  stopped.pose.hidden = false
  Object.assign(van.pose, { speed: 0, waitingFor: 'stopped' })
  expect(reserve(van, van.pose)).toBe(stopped)
  expect(reserve(other, other.pose)).toBeNull()
  stopped.pose.hidden = true
  expect(reserve(van, van.pose)).toBe(other)
})
