import assert from 'node:assert/strict'
import { readCampusGeometry } from './read-campus-geometry'
import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import type {
  Heading,
  TrafficPoint,
} from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { pedestrianCrossings } from '@/components/cqupt-campus/sim/traffic/pedestrian-crossings'
import {
  bodiesMeet,
  roadBodySizes,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { venueStopover } from '@/components/cqupt-campus/sim/traffic/venue-stopover'
import { visitFixture } from './visit-fixture'

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const actors = makeTraffic(campus)

const crossings = pedestrianCrossings(campus.roads)

it('重邮宾馆的学生退进人行带的窄空隙候场，校车沿实际车道通过', () => {
  const student = actors.find((a) => a.id === 'student-35')!,
    bus = actors.find((a) => a.id === 'shuttle-3')!

  const end = student.path!.at(student.path!.length)

  // The afternoon crowd offsets the last step toward the kerb. Two neighbours
  // stand at the hotel facade and the near corner of the approach.
  const arrival = {
    ...end,
    x: end.x + 1.15545,
    y: end.y + 0.27402,
    h: end.h + Math.PI,
    returning: true,
    waiting: true,
    speed: 0,
    activity: 'arrived',
    venue: '重邮宾馆',
  }

  const near = [
    { x: -354.9501, y: -224.762, h: 7.7589 },
    { x: -355.3506, y: -225.5067, h: 1.664 },
  ]

  const stop = student.stopover!(arrival, 18.17)!

  expect(crossings.canStand(arrival.x, arrival.y)).toBe(false)

  const free = (q: Heading) =>
    student.clearSidewalk!(q.x, q.y) &&
    near.every(
      (p) => !bodiesMeet(q, roadBodySizes.student, p, roadBodySizes.student),
    )

  let p: CampusPose = arrival

  for (let i = 0; i < 40; i++) {
    const q = stop.step(0.1, false, free)!

    expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.11)
    expect(free(q)).toBe(true)
    p = q
  }

  expect(p.speed).toBe(0)
  expect(crossings.canStand(p.x, p.y)).toBe(true)

  let drovePast = false

  for (let sec = 0; sec < 160; sec += 0.08) {
    const v = bus.pose(sec)

    if (v.hidden || Math.hypot(v.x - p.x, v.y - p.y) > 15) continue

    drovePast = true
    expect(bodiesMeet(v, roadBodySizes.shuttle, p, [0.41, 0.41])).toBe(false)
  }

  expect(drovePast).toBe(true)
})

it('宾馆门前的最后一小段被占用时，在已走到的人行带抵达，保留邻近校车的净空', () => {
  const walk = actors.find((a) => a.id === 'student-38')!
  const end = walk.path!.at(walk.path!.length)
  const from = { x: -355.3434212, y: -223.3364181, h: 1.700566 }

  const neighbours = [
    { x: -354.6629594, y: -222.8939405, h: 0.915168 },
    { x: -355.1245426, y: -222.2335242, h: 4.405549 },
    { x: -355.0199913, y: -220.3149146, h: 4.366442 },
  ]

  const blocked = neighbours.map((p, i) => ({
    id: 'neighbour-' + i,
    name: '',
    english: '',
    mobile: true,
    kind: 'student',
    pose: () => ({ ...p, activity: 'arrived', speed: 0 }),
  }))

  const timeToEnd = 1.0389345

  const approaching = {
    id: walk.id,
    name: '',
    english: '',
    mobile: true,
    kind: 'student',
    clearSidewalk: walk.clearSidewalk,
    canWaitAt: walk.canWaitAt,
    pose(t: number) {
      const k = Math.min(1, t / timeToEnd)

      return {
        x: from.x + (end.x - from.x) * k,
        y: from.y + (end.y - from.y) * k,
        h: from.h,
        speed: k < 1 ? 1.52 : 0,
        waiting: k === 1,
        activity: k < 1 ? 'walking' : 'arrived',
        secondsToDestination: Math.max(0, timeToEnd - t),
        venue: k === 1 ? '重邮宾馆' : null,
      }
    },
  }

  expect(crossings.canStand(from.x, from.y)).toBe(true)
  expect(crossings.canStand(neighbours[0].x, neighbours[0].y)).toBe(true)

  const sim = trafficController([approaching, ...blocked])

  let last = from,
    arrived

  for (let i = 0; i < 24; i++) {
    const [p, q] = sim.at(i * 0.1)

    expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.21)
    expect(bodiesMeet(p, roadBodySizes.student, q, roadBodySizes.student)).toBe(
      false,
    )
    if (p.activity === 'arrived') {
      expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.001)
      arrived = p
      break
    }

    last = p
  }

  assert(arrived)
  expect(arrived.venue).toBe('重邮宾馆')
  expect(crossings.canStand(arrived.x, arrived.y)).toBe(true)
})

it('香樟园1栋外已经停好的学生收到实际通行请求后侧让，等候处不越过车道', () => {
  const student = actors.find((a) => a.id === 'student-537')!
  const end = student.path!.at(0)

  const arrival = {
    ...end,
    x: end.x - 0.10643798,
    y: end.y - 1.37923242,
    returning: false,
    waiting: true,
    speed: 0,
    activity: 'arrived',
    venue: '香樟园1栋',
  }

  const stop = student.stopover!(arrival, 22)!
  let p: CampusPose = arrival

  for (let i = 0; i < 35; i++) p = stop.step(0.1, false, () => true)!

  expect(Math.hypot(p.x + 261.108, p.y + 346.215)).toBeLessThan(0.02)

  const held = { x: -261.8577, y: -346.1143, h: 0.52744 }
  const destination = { x: -261.834765, y: -346.100963, h: 0.52744 }

  const canStep = (q: Heading) =>
    student.clearSidewalk!(q.x, q.y) &&
    !bodiesMeet(q, roadBodySizes.student, held, roadBodySizes.student)

  const walkOpen = () =>
    [0, 0.2, 0.4, 0.6, 0.8, 1].every(
      (i) =>
        !bodiesMeet(
          p,
          roadBodySizes.student,
          {
            x: held.x + i * (destination.x - held.x),
            y: held.y + i * (destination.y - held.y),
            h: held.h,
          },
          roadBodySizes.student,
        ),
    )

  expect(walkOpen()).toBe(false)
  for (let i = 0; i < 45; i++) {
    if (!walkOpen())
      stop.yieldPassage!(held, destination, roadBodySizes.student[1])

    const q = stop.step(0.1, false, canStep)!

    expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.11)
    expect(canStep(q)).toBe(true)
    p = q
  }

  expect(walkOpen()).toBe(true)
  expect(p.speed).toBe(0)
  expect(crossings.canStand(p.x, p.y)).toBe(true)
  expect(stop.step(0.1, true, () => true)!.joinedWalk).toBe(true)
})

it('数字图书馆前院的学生在墙和人群之间侧让，在人行道留足两人的肩宽', () => {
  const student = actors.find((a) => a.id === 'student-122')!

  const arrival = {
    x: -132.83388,
    y: -581.78767,
    h: 0.553097,
    activity: 'arrived',
    returning: true,
    waiting: true,
    speed: 0,
  }

  const stop = student.stopover!(arrival, 22)!
  const waitingHeading = -0.296903
  let p: CampusPose = arrival

  for (let i = 0; i < 30; i++)
    p = stop.step(0.1, false, (q) => Math.cos(q.h - waitingHeading) > 0.999)!

  expect(Math.hypot(p.x + 131.06482, p.y + 582.32891)).toBeLessThan(0.01)

  const from = { x: -130.30965, y: -582.38256, h: 3.217526 }

  const neighbours = [
    from,
    { x: -131.05148, y: -581.43109, h: 0.153097 },
    { x: -132.85358, y: -581.75576, h: 0.553097 },
  ]

  const step = (d: number) => ({
    x: from.x + d * Math.cos(from.h),
    y: from.y + d * Math.sin(from.h),
    h: from.h,
  })

  const free = (q: Heading) =>
    student.clearSidewalk!(q.x, q.y) &&
    neighbours.every(
      (other) =>
        !bodiesMeet(other, roadBodySizes.student, q, roadBodySizes.student),
    )

  const contact = (q: Heading) =>
    bodiesMeet(q, roadBodySizes.student, p, roadBodySizes.student)

  expect(contact(step(0.19))).toBe(true)
  for (let i = 0; i < 50; i++) {
    if (contact(step(0.19)))
      stop.yieldPassage!(from, step(0.19), roadBodySizes.student[1])

    const q = stop.step(0.1, false, free)!

    expect(free(q)).toBe(true)
    expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.11)
    p = q
  }

  expect(
    Array.from({ length: 26 }, (_, i) => step(i * 0.1)).some(contact),
  ).toBe(false)
})

it('前院需要绕行时，只有人行道上的实际落脚点会请求驻足者挪开', () => {
  const v = visitFixture({ name: '宁静苑2舍' }).visitor.visit
  const [x, y] = v.local(0, -v.run - 8)

  const trip = venueStopover(
    { x, y, h: 0, speed: 0 },
    v,
    () => true,
    () => false,
    10,
  )

  const real: CampusPose[] = [],
    probes: CampusPose[] = []

  trip!.step(0.1, false, (p, moving) => {
    if (moving) real.push(p)
    else probes.push(p)

    return false
  })
  expect(real).toHaveLength(1)
  expect(Math.hypot(real[0].x - x, real[0].y - y)).toBeLessThan(0.14)
  expect(probes.length).toBeGreaterThan(1)
})

it('综合服务中心留出整段门坡，等候者走到旁边的空地', () => {
  const student = actors.find((a) => a.id === 'student-503')!

  const arrival = {
    ...student.pose(202.798934),
    x: -44.88726,
    y: 229.61489,
    h: 1.558,
    waiting: true,
    activity: 'arrived',
    venue: '综合服务中心',
  }

  const wait = student.stopover!(arrival, 22)!

  const onRamp = (p: TrafficPoint) => {
    const x = p.x + 47.09265,
      y = p.y - 228.59399

    const side = x * 0.999955 + y * 0.009457
    const depth = x * 0.009457 - y * 0.999955

    return Math.abs(side) < 1.48 && depth > -4.98 && depth < 0.32
  }

  let p: CampusPose = arrival

  for (let n = 0; n < 40; n++) {
    const next = wait.step(0.1, false, () => true)

    expect(Math.hypot(next!.x - p.x, next!.y - p.y)).toBeLessThan(0.11)
    p = next!
  }

  expect(onRamp(p)).toBe(false)
  expect(Math.hypot(p.x - arrival.x, p.y - arrival.y)).toBeGreaterThan(1)
  expect(student.canWaitAt!(-46.74, 229.64)).toBe(false)
  expect(student.canWaitAt!(p.x, p.y)).toBe(true)
})

it('逸夫楼前完整候场位置放不下时，在场的学生仍能迈一小步给后来者让路', () => {
  const actor = actors.find((a) => a.id === 'student-414')!

  const arrival = {
    ...actor.pose(309.927432),
    x: 10.38222,
    y: -819.17509,
  }

  const wait = actor.stopover!(arrival, 23)!
  const from = { x: 10.06, y: -819.8, h: Math.PI / 2 }
  const next = { ...from, y: from.y + 0.18 }

  const open = (q: Heading) =>
    Math.hypot(q.x - arrival.x, q.y - arrival.y) < 1.3 &&
    !bodiesMeet(q, roadBodySizes.student, from, roadBodySizes.student)

  let p: CampusPose = arrival

  for (let i = 0; i < 25; i++) p = wait.step(0.1, false, open)!

  expect(Math.hypot(p.x - arrival.x, p.y - arrival.y)).toBeLessThan(0.01)
  for (let i = 0; i < 60; i++) {
    if (bodiesMeet(next, roadBodySizes.student, p, roadBodySizes.student))
      wait.yieldPassage!(from, next, roadBodySizes.student[1])

    const q = wait.step(0.1, false, open)!

    expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeLessThan(0.11)
    expect(open(q)).toBe(true)
    p = q
  }

  expect(actor.canWaitAt!(p.x, p.y)).toBe(true)
  expect(
    bodiesMeet(next, roadBodySizes.student, p, roadBodySizes.student),
  ).toBe(false)
})

it('大学城食堂候场时给坡道边缘留出肩宽', () => {
  const actor = actors.find((a) => a.id === 'student-310')!

  const arrival = {
    ...actor.pose(327.053942),
    x: 93.3251,
    y: -116.56148,
    h: 0.177,
  }

  const stop = actor.stopover!(arrival, 22)!
  let last: CampusPose = arrival

  for (let i = 0; i < 35; i++) {
    const p = stop.step(0.1, false, () => true)!

    expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.11)
    last = p
  }

  expect(actor.canWaitAt!(93, -114.74)).toBe(false)
  expect(actor.canWaitAt!(last.x, last.y)).toBe(true)
  expect(last.speed).toBe(0)
})

it.each([true, false])(
  '二教闭门后 635 号有短暂停留动作并结束行程，原地能否侧移 %s',
  (free) => {
    const actor = actors.find((a) => a.id === 'student-635')!

    const arrival = Array.from({ length: 800 }, (_, i) =>
      actor.pose(i / 8),
    ).find((p) => p.activity === 'arrived' && p.venue === '第二教学楼')!

    const stop = actor.stopover!(arrival, 22.9)!

    const poses = Array.from({ length: 160 }, () =>
      stop.step(0.1, false, () => free),
    )

    expect(
      poses.some(
        (p) =>
          ['checkingPhone', 'waterBreak'].includes(p!.detail!) && !p!.speed,
      ),
    ).toBe(true)
    expect(
      poses.some((p) => p!.opacity! > 0 && p!.opacity! < 1 && !p!.hidden),
    ).toBe(true)
    expect(poses.at(-1)).toMatchObject({ hidden: true, speed: 0 })
    expect(stop.step(0.1, true, () => false)!.hidden).toBe(true)
    expect(stop.step(0.1, true, () => true)!.hidden).toBeFalsy()
  },
)

it('宽阔门前会选择不同的休息位置，停留期间也会放下手机', async () => {
  const { forecourtWait } =
    await import('@/components/cqupt-campus/sim/traffic/forecourt-wait')

  const stops = [0.03, 0.23, 0.42, 0.62, 0.83].map((v) => {
    const stop = forecourtWait(
      { x: 0, y: 0, h: 0, speed: 0 },
      () => true,
      { canStand: () => true, blocksApproach: () => false },
      () => true,
      v,
    )

    return Array.from({ length: 85 }, () => stop.step(0.1, false, () => true)!)
  })

  expect(
    new Set(stops.map((s) => s[40].x.toFixed(2) + ',' + s[40].y.toFixed(2)))
      .size,
  ).toBeGreaterThan(3)
  expect(
    stops.some(
      (s) =>
        s.some((p) => p.detail === 'checkingPhone') &&
        s.slice(55).some((p) => p.detail !== 'checkingPhone' && !p.speed),
    ),
  ).toBe(true)
})

it('前院驻足时同一次看手机不会反复收起又马上掏出，等待中能活动肩膀', async () => {
  const { forecourtWait } =
    await import('@/components/cqupt-campus/sim/traffic/forecourt-wait')

  const seen = new Set()

  for (const v of [0.31, 0.72, 0.91]) {
    const stop = forecourtWait(
      { x: 1, y: 2, h: 0, speed: 0 },
      () => true,
      { canStand: () => true, blocksApproach: () => false },
      () => true,
      v,
      0.78,
    )

    let last = 0

    for (let i = 0; i < 125; i++) {
      const p = stop.step(0.1, false, () => true)!

      seen.add(p.detail)
      if (p.detail === 'checkingPhone') {
        expect(p.gestureTime!).toBeGreaterThanOrEqual(last)
        last = p.gestureTime!
      }
    }
  }

  expect(seen.has('shoulderBreak')).toBe(true)
})
