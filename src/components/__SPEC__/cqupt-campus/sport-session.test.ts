import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { visitFixture } from './visit-fixture'
import { fieldFixture } from './model-fixture'
import { actorLabels, travellerFixture } from './traffic-fixture'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { sportSessions } from '@/components/cqupt-campus/sim/activities/sport-session'

function dormEntrance(length: number) {
  const { visitor } = visitFixture({ name: '宿舍' })

  return {
    forecourt: false as const,
    threshold: length,
    entrance: {
      ...visitor.visit,
      run: 0,
      gate: length,
      door: [length, 0] as Coordinate,
      n: [1, 0] as Coordinate,
      u: [0, 1] as Coordinate,
    },
  }
}

it('离场侧身绕人时，速度和朝向随实际步伐，临近门口的最后半步也按位移计速', () => {
  const path = {
    ...dormEntrance(7.13),
    length: 7.13,
    at: (x: number) => ({ x, y: 0, h: 0 }),
    destination: '宿舍',
  }

  const runner = {
    ...actorLabels,
    id: 'runner',
    kind: 'runner',
    sport: { field: fieldFixture({}), walk: () => path },
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'running' }),
  }

  let reserved: CampusPose | undefined

  const space = {
    place() {},
    canWalk: (_: number, p: CampusPose) => {
      if (p.x >= 2.2 && p.x <= 3.2 && Math.abs(p.y) <= 0.33) return false

      reserved = p

      return true
    },
  }

  const sessions = sportSessions([runner])

  sessions.step(0, 0, 21, space)

  let previous = sessions.positions.get(0)
  let steppedAside = false

  for (let tick = 1; tick <= 100; tick++) {
    sessions.step(tick / 10, 0.1, 21, space)

    const p = requiredFixture(sessions.positions.get(0))

    const dx = p.x - previous!.x,
      dy = p.y - previous!.y

    if (Math.abs(dy) > 0.01) steppedAside = true

    expect(p.speed).toBeCloseTo(Math.hypot(dx, dy) / 0.1)
    if (p.speed > 0) {
      expect(reserved!.h).toBeCloseTo(p.h)
      expect(Math.cos(p.h) * p.speed * 0.1).toBeCloseTo(dx)
      expect(Math.sin(p.h) * p.speed * 0.1).toBeCloseTo(dy)
    }

    previous = p
    if (p.hidden) break
  }

  expect(steppedAside).toBe(true)
  expect(previous!.hidden).toBe(true)
})

it('同一跑道的学生各自返场，先到的重新起跑时另一个人仍在步行', () => {
  const sport = {
    field: fieldFixture({}),
    walk([x, y]: Coordinate, slot: number) {
      return {
        forecourt: true as const,
        length: slot === 1 ? 8 : 64,
        at: (d: number) => ({ x: x + d, y, h: 0 }),
        destination: '宿舍',
      }
    },
  }

  const runners = [0, 1].map((lane) => ({
    ...actorLabels,
    kind: 'runner',
    id: 'runner-' + lane,
    sport,
    pose: (t: number) => ({
      x: lane * 2,
      y: t * 2.5,
      h: Math.PI / 2,
      speed: 2.5,
      activity: 'running',
    }),
  }))

  const sessions = sportSessions(runners)
  const space = { place() {}, canWalk: () => true }

  sessions.step(0, 0, 3, space, true)
  for (let tick = 1; tick <= 70; tick++)
    sessions.step(tick / 10, 0.1, 7 + tick / 150, space)

  expect(sessions.positions.get(0)).toMatchObject({
    activity: 'running',
    speed: 2.5,
  })
  expect(sessions.positions.get(0)!.y).toBeGreaterThan(1)
  expect(sessions.positions.get(1)!.activity).toBe('backToCourt')
  expect(sessions.positions.get(1)!.speed).toBeCloseTo(1.6)
})

it('雨停后按回场路程判断是否赶得上训练，次日清晨再从宿舍出发', () => {
  const route = {
    ...dormEntrance(80),
    length: 80,
    at: (x: number) => ({ x, y: 0, h: 0 }),
    destination: '宁静苑2舍',
  }

  const athlete = {
    ...actorLabels,
    kind: 'runner',
    id: 'runner-1',
    sport: { field: fieldFixture({}), walk: () => route },
    pose: () => ({
      x: 0,
      y: 0,
      h: 0,
      speed: 2.5,
      activity: 'running',
      venue: '太极运动场',
    }),
  }

  const space = { place() {}, canWalk: () => true }
  const sessions = sportSessions([athlete])

  const at = (time: number, dt: number, hour: number) => {
    sessions.step(time, dt, hour, space)

    return sessions.positions.get(0)
  }

  expect(at(98, 0, 16)).toMatchObject({ destination: '宁静苑2舍', venue: null })
  expect(at(155, 57, 19)).toMatchObject({ hidden: true, venue: '宁静苑2舍' })
  expect(at(161, 0.1, 20.2)!.activity).toBe('sheltering')
  expect(at(162, 0.1, 7.1)).toMatchObject({
    activity: 'backToCourt',
    destination: '太极运动场',
  })
})

it('离闭场还够跑一段时，跑步者可以返场，不必额外预留一轮篮球攻防的时间', () => {
  const path = {
    forecourt: true as const,
    length: 12,
    at: (x: number) => ({ x, y: 0, h: 0 }),
  }

  const sport = { field: fieldFixture({}), walk: () => path }

  const athlete = {
    ...actorLabels,
    id: 'runner',
    kind: 'runner',
    sport,
    pose: () => ({ x: 0, y: 0, h: 0, speed: 2.5, activity: 'running' }),
  }

  const space = { place() {}, canWalk: () => true }
  const sessions = sportSessions([athlete])

  sessions.step(0, 0, 3, space, true)
  for (let tick = 1; tick <= 90; tick++)
    sessions.step(tick / 10, 0.1, 20 + tick / 150, space)

  expect(sessions.positions.get(0)!.activity).toBe('running')
})

it('运动员在回宿舍的公共步道上提前绕过等候者，继续抵达宿舍', async () => {
  const { walkingSpace } =
    await import('@/components/cqupt-campus/sim/traffic/walking-space')

  const { bodiesMeet } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-bodies')

  const route = {
    ...dormEntrance(12),
    length: 12,
    at: (x: number) => ({ x, y: 0, h: 0 }),
    destination: '宿舍',
  }

  const runner = {
    ...actorLabels,
    id: 'runner',
    kind: 'runner',
    sport: { field: fieldFixture({}), walk: () => route },
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0 }),
  }

  const waiting = travellerFixture({
    actor: { id: 'waiting', kind: 'student' },
    pose: { x: 6, y: 0, h: 0, speed: 0 },
    size: [0.31, 0.31],
  })

  const sessions = sportSessions([runner])

  const space = walkingSpace(
    [{ ...travellerFixture({ actor: runner }), actor: runner }],
    [waiting],
    new Map(),
    bodiesMeet,
  )

  sessions.step(0, 0, 21, space)

  let early = false

  for (let tick = 1; tick <= 220; tick++) {
    sessions.step(tick * 0.05, 0.05, 21, space)

    const p = requiredFixture(sessions.positions.get(0))

    if (p.x < 4.5 && Math.abs(p.y) > 0.1) early = true

    expect(bodiesMeet(p, [0.31, 0.31], waiting.pose, waiting.size)).toBe(false)
  }

  expect(early).toBe(true)
  expect(sessions.positions.get(0)!.activity).toBe('sheltering')
})

it('室外训练分早晚时段，队伍可以只到场一次，各自安排午休', async () => {
  const { practiceEnd } =
    await import('@/components/cqupt-campus/sim/sport-hours')

  const teams = Array.from({ length: 48 }, (_, i) =>
    practiceEnd('team-' + i, 'winter'),
  )

  expect(
    teams.some((end) => end(10) > 10 && end(12.8) === 0 && end(17) > 17),
  ).toBe(true)
  expect(teams.some((end) => end(10) > 10 && !end(17))).toBe(true)
  expect(teams.some((end) => !end(10) && end(17) > 17)).toBe(true)
  expect(teams.every((end) => !end(6.9) && !end(21))).toBe(true)
})
