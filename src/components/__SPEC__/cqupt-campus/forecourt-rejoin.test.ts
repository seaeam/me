import { readCampusGeometry } from './read-campus-geometry'
import type { doorwayPath } from '@/components/cqupt-campus/sim/traffic/doorway-path'
import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import type {
  Heading,
  TrafficPoint,
} from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { readFileSync } from 'node:fs'
import { beforeAll, expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { pedestrianCrossings } from '@/components/cqupt-campus/sim/traffic/pedestrian-crossings'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { bodiesMeet } from '@/components/cqupt-campus/sim/traffic/traffic-controller'

let residents: CampusActor[], crossings: ReturnType<typeof pedestrianCrossings>

const arrivals: Record<number, { x: number; y: number; returning: boolean }> = {
  342: { x: 180.4034, y: -165.9456, returning: true },
  571: { x: -236.8888, y: 740.9684, returning: false },
  616: { x: -201.9544, y: 760.3281, returning: true },
}

beforeAll(() => {
  const model = makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
  )

  residents = makeTraffic(model)
  crossings = pedestrianCrossings(model.roads)
})

it.each([
  ['明理苑2舍', 342],
  ['明志苑1舍', 571],
])('%s返舍学生在绕行中遇到新队列后仍可沿空处进门', (venue, id) => {
  const actor = residents.find((a) => a.id === 'student-' + id)!
  const trip = actor.stopover!({ ...arrivals[id], speed: 0, h: 0 }, 0.7)!
  const route = trip.pose.route as ReturnType<typeof doorwayPath>
  const door = route.entrance

  const gap = (a: TrafficPoint, b: TrafficPoint) =>
    Math.hypot(a.x - b.x, a.y - b.y)

  const crowd = [route.at(4)]

  let prior = trip.pose,
    joinedQueue = false,
    crossedDoor = false

  expect(prior.venue).toBe(venue)

  for (let tick = 0; tick < 1000; tick++) {
    const p = trip.step(0.1, false, (q) => crowd.every((c) => gap(c, q) > 0.68))

    if (!p) continue

    expect(gap(p, prior)).toBeLessThan(0.14)
    expect(crowd.every((c) => gap(c, p) > 0.68)).toBe(true)
    if (!p.entrance) {
      expect(actor.clearSidewalk!(p.x, p.y, 0.31)).toBe(true)
      expect(crossings.blocksApproach([prior.x, prior.y], [p.x, p.y])).toBe(
        false,
      )
    }

    if (!joinedQueue && p.route !== route && route.nearest(p.x, p.y) > 5.6) {
      // A second file reaches the original approach after the walker is
      // already alongside it. The next clear gap is past the whole file.
      for (let d = 4; d <= 13.5; d += 0.8) crowd.push(route.at(d))

      joinedQueue = true
    }

    if (p.indoor && !prior.indoor) {
      const lateral =
        (p.x - door.door[0]) * door.u[0] + (p.y - door.door[1]) * door.u[1]

      expect(Math.abs(lateral)).toBeLessThan(1)
      crossedDoor = true
    }

    prior = p
    if (p.hidden) break
  }

  expect(joinedQueue).toBe(true)
  expect(crossedDoor).toBe(true)
  expect(prior.hidden).toBe(true)
})

it('明志苑1舍两人同时从各自的前院入门时能跟随前面的人通过', () => {
  const ids = [571, 616]

  const people = ids.map((id) => {
    const actor = residents.find((a) => a.id === 'student-' + id)!
    const trip = actor.stopover!({ ...arrivals[id], speed: 0, h: 0 }, 0.7)!

    expect(trip.pose.venue).toBe('明志苑1舍')

    return { trip, pose: trip.pose, done: false }
  })

  // At Mingzhi both approaches converge beside someone standing near the steps.
  const standing = people[1].pose.route!.at(8.5)
  let nearest = Infinity

  for (let tick = 0; tick < 1600; tick++) {
    const secondStarted = tick / 10 >= 32.75

    for (const [i, person] of people.entries()) {
      if (person.done || (i === 1 && !secondStarted)) continue

      const other = people[1 - i]
      const seesOther = secondStarted && !other.done && !other.pose.hidden

      const p = person.trip.step(0.1, false, (q) => {
        if (Math.hypot(q.x - standing.x, q.y - standing.y) <= 0.69) return false

        return (
          !seesOther || !bodiesMeet(q, [0.31, 0.31], other.pose, [0.31, 0.31])
        )
      })

      if (!p) continue

      expect(Math.hypot(p.x - person.pose.x, p.y - person.pose.y)).toBeLessThan(
        0.14,
      )
      if (seesOther) {
        nearest = Math.min(
          nearest,
          Math.hypot(p.x - other.pose.x, p.y - other.pose.y),
        )
        expect(bodiesMeet(p, [0.25, 0.22], other.pose, [0.25, 0.22])).toBe(
          false,
        )
      }

      person.done = Boolean(p.hidden)
      person.pose = p
    }

    if (people.every((person) => person.done)) break
  }

  expect(nearest).toBeLessThan(1.3)
  expect(people.every((person) => person.done)).toBe(true)
})

it('住户一过门便沿入门的一侧到达，让门厅中间的访客继续使用原路线', () => {
  const actor = residents.find((a) => a.id === 'student-568')!

  const trip = actor.stopover!(
    { h: 0, speed: 0, x: -238.007, y: 741.7357, returning: true },
    0.7,
  )!

  const door = (trip.pose.route as ReturnType<typeof doorwayPath>).entrance
  const [x, y] = door.local(0.28, 2.23)
  const visitor = { x, y, h: Math.atan2(-door.n[1], -door.n[0]) }

  const clear = (p: Heading) =>
    !bodiesMeet(p, [0.31, 0.31], visitor, [0.31, 0.31])

  let prior = trip.pose

  for (let i = 0; !prior.hidden && i < 1000; i++) {
    const p = trip.step(0.1, false, clear)

    if (!p) continue

    expect(Math.hypot(p.x - prior.x, p.y - prior.y)).toBeLessThan(0.14)
    expect(clear(p)).toBe(true)
    prior = p
  }

  expect(prior.indoor).toBe(door.place.id)
  expect(prior.hidden).toBe(true)
})
