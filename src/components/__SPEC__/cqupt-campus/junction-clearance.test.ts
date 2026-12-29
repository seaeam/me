import { actorLabels } from './traffic-fixture'
import type {
  RoadPose,
  Road,
  Footprint,
} from '@/components/cqupt-campus/sim/traffic/traffic-types'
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

it('相邻路口开场时，小车先让已进入下一路口的校车通过', () => {
  // 复现两个相距 24 米的路口。小车刚到第一个路口，校车已在第二个路口内。
  const straight = {
    ...lane,
    junctions: [lane.junctions[0], { key: 'second', distance: 74 }],
  }

  const crossing = {
    ...lane,
    junctions: [{ key: 'second', distance: 50 }],
    at: (d: number) => ({ x: 24, y: d - 50, h: Math.PI / 2 }),
  }

  function vehicle(kind: string, path: Road, start: number) {
    return {
      ...actorLabels,
      id: kind,
      kind,
      path,
      pose(t: number) {
        const distance = start + 3 * t

        return { ...path.at(distance), distance, speed: 3, activity: 'driving' }
      },
    }
  }

  const sim = trafficController([
    vehicle('car', straight, 49.5),
    vehicle('shuttle', crossing, 46),
  ])

  let yielded = false

  for (let tick = 0; tick <= 100; tick++) {
    const [car, bus] = sim.at(tick / 5)

    expect(bodiesMeet(car, [2.2, 1.02], bus, [5.75, 1.38])).toBe(false)
    if (car.waitingFor === 'shuttle') yielded = true
  }

  const [car, bus] = sim.at(20)

  expect(yielded).toBe(true)
  expect(bus.y).toBeGreaterThan(10)
  expect(car.x).toBeGreaterThan(34)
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
