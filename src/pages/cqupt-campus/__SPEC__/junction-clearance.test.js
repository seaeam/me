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
