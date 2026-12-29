import type { TrafficPoint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { expect, it } from 'vitest'
import { venueStopover } from '@/components/cqupt-campus/sim/traffic/venue-stopover'
import { visitFixture } from './visit-fixture'

it('门前有人临时停留时，后到的行人从空侧绕开后继续进门', () => {
  const v = visitFixture({ name: '宁静苑2舍' }).visitor.visit
  const [x, y] = v.local(0, -v.run - 8)

  const trip = venueStopover(
    { x, y, speed: 0, h: 0 },
    v,
    () => true,
    () => false,
    10,
  )

  const at = trip!.pose.route!.at(3.8)
  const free = (p: TrafficPoint) => Math.hypot(p.x - at.x, p.y - at.y) >= 0.85
  let last = trip!.pose

  for (let tick = 0; tick < 300; tick++) {
    const p = trip!.step(0.1, false, free) ?? last

    expect(free(p)).toBe(true)
    expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.18)
    if (p.hidden) return

    last = p
  }

  throw Error('门前可绕行，人物仍未穿过门洞')
})

it('短门前通道两侧同时并入一列时能依次进门', () => {
  const v = { ...visitFixture({ name: '明理苑9舍' }).visitor.visit, run: 0 }

  const trips = [-1, 1].map((side) => {
    const [x, y] = v.local(0.74 + side * 0.97, -v.run - 0.78)

    return venueStopover(
      { x, y, h: 0, speed: 0 },
      v,
      () => true,
      () => false,
      10,
    )!
  })

  const people = trips.map((t) => t.pose)

  for (let tick = 0; tick < 90; tick++) {
    for (const [i, trip] of trips.entries()) {
      const current = people[i],
        other = people[1 - i]

      if (current.hidden) continue

      const p = trip.step(0.15, false, (next, moving) => {
        if (
          other.hidden ||
          Math.hypot(next.x - other.x, next.y - other.y) > 0.68
        )
          return true
        if (moving) trips[1 - i].yieldPassage?.(current, next, 0.32)

        return false
      })

      if (!p) continue

      expect(Math.hypot(p.x - current.x, p.y - current.y)).toBeLessThan(0.21)
      people[i] = p
    }
  }

  expect(people.map((p) => p.hidden)).toEqual([true, true])
})
