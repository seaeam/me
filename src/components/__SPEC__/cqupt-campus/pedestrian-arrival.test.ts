import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { actorLabels } from './traffic-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import {
  trafficController,
  bodiesMeet,
  roadBodySizes,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { venueStopover } from '@/components/cqupt-campus/sim/traffic/venue-stopover'
import { visitFixture } from './visit-fixture'

function campusModel() {
  const geo = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  return makeCampus(
    geo('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    geo('atlas'),
  )
}

function campusWalkers() {
  return makeTraffic(campusModel())
}

it('长波楼前两人相隔不到一米抵达时，可以在各自的空位候场并开始下一趟', () => {
  const students = campusWalkers().filter((a) =>
    ['student-197', 'student-200'].includes(a.id),
  )

  expect(students.length).toBe(2)

  const sim = trafficController(students)

  let waiting = 0,
    walkedAgain = false

  for (let n = 0; n <= 3600; n++) {
    const t = n / 3
    const [other, p] = sim.at(t, 10 + t / 15)

    if (p.hidden || other.hidden) continue

    expect(bodiesMeet(p, [0.25, 0.22], other, [0.25, 0.22])).toBe(false)
    if (p.waitingFor === students[0].id && p.speed === 0) waiting++
    else waiting = 0

    expect(waiting / 3).toBeLessThan(12)
    if (t > 900 && p.speed > 1 && p.distance! > 5) walkedAgain = true
  }

  expect(walkedAgain).toBe(true)
})

it('离开明理苑2舍步道起点的学生给迎面返舍的人退让，随后双方继续前进', () => {
  const students = campusWalkers().filter(
    (a) =>
      a.kind === 'student' &&
      [0, a.path!.length].some((d) => {
        const p = a.path!.at(d)

        return Math.hypot(p.x - 116, p.y + 173) < 18
      }),
  )

  const sim = trafficController(students)

  const i = students.findIndex((a) => a.id === 'student-371'),
    j = students.findIndex((a) => a.id === 'student-373')

  let stuck = 0,
    cutThroughWall = false,
    departed = false

  for (let n = 0; n <= 1470; n++) {
    const t = n / 3,
      poses = sim.at(t, 10 + t / 15),
      a = poses[i],
      b = poses[j]

    if (
      !b.hidden &&
      !b.entrance &&
      !b.indoor &&
      Math.hypot(b.x - 116, b.y + 173) < 4 &&
      !students[j].clearSidewalk!(b.x, b.y, 0.31)
    )
      cutThroughWall = true
    if (a.waitingFor === students[j].id && b.waitingFor === students[i].id)
      stuck++
    else stuck = 0

    expect(stuck / 3).toBeLessThan(15)
    if (t > 395 && b.speed > 1 && b.distance! > 6 && !b.hidden) departed = true
  }

  expect(cutThroughWall).toBe(false)
  expect(departed).toBe(true)
})

it('楼外暂时不能入内的学生走到步道边候场，将抵达点留给后面的同学', () => {
  const actor = requiredFixture(
    campusWalkers().find((a) => a.id === 'student-527'),
  )

  const pose = actor.pose(actor.entryClock!)
  const wait = requiredFixture(actor.stopover!(pose, 22))

  expect(wait).toBeTruthy()

  let p = pose

  for (let tick = 0; tick < 60; tick++) {
    const next = requiredFixture(wait.step(0.1, false, () => true))

    expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeLessThan(0.14)
    expect(actor.clearSidewalk!(next.x, next.y, 0.31)).toBe(true)
    p = next
  }

  expect(p.hidden).toBeFalsy()
  expect(Math.hypot(p.x - pose.x, p.y - pose.y)).toBeGreaterThan(1.4)
})

it('入口坡上有人站定时，中央路线的访客也能在门框净宽内让身通过', () => {
  const base = visitFixture({ id: 'library', name: '老图书馆' }).visitor.visit

  const door: typeof base = {
    ...base,
    run: 4,
    gate: 4,
    door: [4, 0],
    n: [1, 0],
    u: [0, 1],
    place: base.place,
  }

  const reader = {
    ...actorLabels,
    kind: 'student',
    id: 'direct',
    visit: door,
    returnDelay: () => 0,
    pose(t: number) {
      return {
        x: t,
        y: 0,
        h: 0,
        distance: t,
        speed: 1,
        activity: 'walking',
        ramp: Math.min(1, Math.max(0, t / 4)),
        indoor: t > 4 ? 'library' : null,
      }
    },
  }

  const paused = {
    ...actorLabels,
    kind: 'student',
    id: 'paused',
    pose: () => ({ x: 2.4, y: 0.15, h: -1.4, speed: 0, activity: 'enter' }),
  }

  const sim = trafficController([reader, paused])
  let through = false

  for (let tick = 0; tick < 170; tick++) {
    const [p, q] = sim.at(tick * 0.1, 10)

    expect(bodiesMeet(p, [0.25, 0.22], q, [0.25, 0.22])).toBe(false)
    expect(Math.abs(p.y)).toBeLessThan(0.84)
    if (p.x > 4) through = true
  }

  expect(through).toBe(true)
})

it('宾馆临时不接待时，学生在车道转弯扫过的范围外候场', () => {
  const people = campusWalkers()
  const actor = requiredFixture(people.find((a) => a.id === 'student-32'))
  const bus = requiredFixture(people.find((a) => a.id === 'shuttle-4'))
  const end = actor.path!.at(actor.path!.length)

  const arrival = {
    ...end,
    // The arriving student has passed someone on the narrow hotel pavement.
    x: end.x - 0.517,
    y: end.y - 0.28,
    h: end.h + Math.PI,
    returning: true,
    waiting: true,
    speed: 0,
    activity: 'arrived',
    venue: '重邮宾馆',
  }

  const wait = requiredFixture(actor.stopover!(arrival, 18.17))
  const nearSideOccupied = (p: CampusPose) => p.y <= arrival.y + 0.15
  let standing: CampusPose = arrival

  for (let n = 0; n < 80; n++) {
    const p = requiredFixture(wait.step(0.1, false, nearSideOccupied))

    expect(Math.hypot(p.x - standing.x, p.y - standing.y)).toBeLessThan(0.14)
    standing = p
  }

  expect(standing.speed).toBe(0)
  expect(
    Math.hypot(standing.x - arrival.x, standing.y - arrival.y),
  ).toBeGreaterThan(1.4)

  let passes = 0

  for (let t = 0; t < 1600; t += 0.1) {
    const p = bus.pose(t)

    if (p.hidden || Math.hypot(p.x - standing.x, p.y - standing.y) > 9) continue

    passes++
    expect(
      bodiesMeet(p, roadBodySizes.shuttle, standing, [0.41, 0.41]),
      '车身扫过候场点',
    ).toBe(false)
  }

  expect(passes).toBeGreaterThan(0)
})

it('来自相反方向的两名学生可依次汇入同一入门台阶，不在台阶脚对顶', () => {
  const { visitor: student } = visitFixture({ name: '宁静苑3舍' })
  const door = student.visit

  const people = [-1, 1].map((side) => {
    const [x, y] = door.local(0.74 + side * 7, -door.run - 0.65)

    const trip = requiredFixture(
      venueStopover(
        { x, y, h: 0, speed: 0 },
        door,
        () => true,
        () => false,
        15,
      ),
    )

    expect(trip.pose.destination).toBe('宁静苑3舍')
    expect(trip.pose.destinationEnglish).toBe('Ningjing Hall 3')

    return { trip, pose: trip.pose }
  })

  for (let tick = 0; tick < 700; tick++) {
    for (const [index, person] of people.entries()) {
      const other = people[1 - index]

      const p = person.trip.step(
        0.05,
        false,
        (next) =>
          other.pose.hidden ||
          !bodiesMeet(next, [0.31, 0.31], other.pose, [0.31, 0.31]),
      )

      if (p) person.pose = p
    }

    if (!people.some((p) => p.pose.hidden))
      expect(
        bodiesMeet(people[0].pose, [0.25, 0.22], people[1].pose, [0.25, 0.22]),
      ).toBe(false)
  }

  expect(people.map((p) => p.pose.hidden)).toEqual([true, true])
})
