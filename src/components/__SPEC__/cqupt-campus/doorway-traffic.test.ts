import { readCampusGeometry } from './read-campus-geometry'
import type { TrafficPoint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { venueStopover } from '@/components/cqupt-campus/sim/traffic/venue-stopover'
import { visitFixture } from './visit-fixture'

function campusTraffic() {
  const campus = makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
  )

  return makeTraffic(campus)
}

it('宁静苑两处门阶能排空对向人流，进出的人都能继续走', () => {
  const all = campusTraffic()

  const doors = all.flatMap(({ visit }) =>
    visit?.place.entrancePhoto ? [visit] : [],
  )

  const people = all.filter((a) => {
    if (a.sport?.field.use === 'basketball') return true
    if (a.kind !== 'student') return false
    if (doors.includes(a.visit!)) return true

    return [0, a.path!.length].some((d) => {
      const p = a.path!.at(d)

      return doors.some(
        (v) => Math.hypot(p.x - v.door[0], p.y - v.door[1]) < 30,
      )
    })
  })

  const sim = trafficController(people)
  const stopped = new Map<number, number>()
  let crossings = 0

  for (let tick = 0; tick <= 3350; tick++) {
    const onPorch = []

    for (const [i, p] of sim.at(tick * 0.15).entries()) {
      const onSteps =
        people[i].kind !== 'ball' &&
        !p.hidden &&
        doors.some((v) => {
          const x = p.x - v.door[0],
            y = p.y - v.door[1]

          const side = x * v.u[0] + y * v.u[1]
          const forward = x * v.n[0] + y * v.n[1]

          return Math.abs(side) < 1.15 && forward > -v.run && forward < 0.8
        })

      if (onSteps) {
        for (const q of onPorch)
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.58)

        onPorch.push(p)
        if (p.speed > 0.2) crossings++
      }
      if (!onSteps || p.speed > 0.05 || p.activity === 'arrived') {
        stopped.delete(i)
        continue
      }

      const since = stopped.get(i) ?? tick

      stopped.set(i, since)
      expect((tick - since) * 0.15, people[i].id + ' 停滞在门阶').toBeLessThan(
        12,
      )
    }
  }

  expect(crossings).toBeGreaterThan(30)
})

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

it('两队从不同球场回明志苑，与绕行的学生先后进门，次晨返场恢复比赛', () => {
  const all = campusTraffic()
  const players = new Set(['player-19', 'player-23'])

  const teams = new Set(
    all.filter((a) => players.has(a.id)).map((a) => a.sport),
  )

  const site = all.find((a) => a.visit?.place.id === 'way/1501045057')!.visit

  const actors = all.filter(
    (a) =>
      teams.has(a.sport) ||
      (a.kind === 'student' &&
        [0, a.path!.length].some((d) => {
          const p = a.path!.at(d)

          return Math.hypot(p.x - site!.door[0], p.y - site!.door[1]) < 90
        })),
  )

  const people = actors.filter((a) => players.has(a.id))
  const sim = trafficController(actors)

  const arrived = new Set(),
    resumed = new Set()

  for (let i = 0; i < 1750; i++) {
    const poses = sim.at(i * 0.3)

    for (const a of people) {
      const p = poses[actors.indexOf(a)]

      if (
        p.hidden &&
        p.activity === 'sheltering' &&
        p.venue === site!.place.name
      )
        arrived.add(a.id)
      if (arrived.has(a.id) && !p.walkingHome && !p.hidden) resumed.add(a.id)
    }

    if (resumed.size === people.length) break
  }

  expect(arrived).toEqual(players)
  expect(resumed).toEqual(players)
}, 30000)

it('明志苑门内的来访者与归寝者可以错身而过', () => {
  const campus = makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
    'winter',
  )

  const people = makeTraffic(campus)
  const sim = trafficController(people)
  const index = people.findIndex((a) => a.id === 'student-596')
  const pose = sim.at(185)[index]
  const next = sim.at(210)[index]

  expect(Math.hypot(pose.x - next.x, pose.y - next.y)).toBeGreaterThan(2)
}, 30000)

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
