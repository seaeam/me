import { expect, it } from 'vitest'
import { junctionReservations } from '../junction-clearance'
import { bodiesMeet, trafficController } from '../traffic-controller'

const vehicles = [
  ['shuttle', 5.75, 1.38],
  ['van', 2.65, 1.12],
  ['car', 2.2, 1.02],
  ['cycle', 0.96, 0.35],
]

const lane = {
  length: 150,
  junctions: [{ key: 'crossing', distance: 50 }],
  at: (distance) => ({ x: distance - 50, y: 0, h: 0 }),
}

function approaching(kind, size) {
  const distance = 50 - 15 - size[0]

  return {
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
      actor: { kind: 'car' },
      pose: { x: 0, y: 0, h: 0, speed: 0 },
      size: [2.2, 1.02],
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
      at: (distance) => ({ x: 0, y: distance - 50, h: Math.PI / 2 }),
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
      kind,
      path: lane,
      pose(t) {
        const distance = 15 + 3 * t

        return { ...lane.at(distance), distance, speed: 3, activity: 'driving' }
      },
    }

    const parked = {
      id: 'parked',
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
  const cross = { ...lane, at: (d) => ({ x: 0, y: d - 50, h: Math.PI / 2 }) }

  across.actor.path = cross
  Object.assign(across.pose, cross.at(across.pose.distance))

  const stopped = {
    actor: { kind: 'car' },
    size: [2.2, 1.02],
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
