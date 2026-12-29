import type { Footprint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { actorLabels } from './traffic-fixture'
import { CampusPath as Path } from '@/components/cqupt-campus/sim/traffic/campus-path'
import { expect, it } from 'vitest'
import {
  bodiesMeet,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'

it('窄道倒车让行时按实际后退距离报速，退到起点后停稳等待', () => {
  const car = (id: string, start: number, direction: number) => ({
    ...actorLabels,
    id,
    kind: 'car',
    pose(t: number) {
      return {
        x: start + direction * 1.5 * t,
        y: 0,
        h: direction > 0 ? 0 : Math.PI,
        speed: 1.5,
        activity: 'driving',
      }
    },
  })

  const sim = trafficController([car('a', 5.5, -1), car('z', 0, 1)])
  let previous = sim.at(0)[1]
  let reversed = false
  let held = false

  for (let tick = 1; tick <= 50; tick++) {
    const [other, p] = sim.at(tick / 10)

    expect(bodiesMeet(p, [2.2, 1.02], other, [2.2, 1.02])).toBe(false)
    if (p.x < previous.x) {
      expect(p.speed).toBeCloseTo((previous.x - p.x) * 10)
      expect(p.activity).toBe('givingWay')
      reversed = true
    } else if (reversed && p.x === 0) {
      expect(p.speed).toBe(0)
      expect(p.activity).toBe('reverseWait')
      held = true
    }

    previous = p
  }

  expect(reversed && held).toBe(true)
})

it.each([
  ['shuttle', [5.75, 1.38]],
  ['van', [2.65, 1.12]],
  ['car', [2.2, 1.02]],
  ['cycle', [0.96, 0.35]],
] as const)(
  '%s 预见较快学生横穿时逐步制动，行人先通过，再从静止逐步提速',
  (kind, size) => {
    const cruise = 1.5

    const vehicle = {
      ...actorLabels,
      id: 'vehicle',
      kind,
      pose(t: number) {
        return {
          x: -size[0] - 6 + t * cruise,
          y: 0,
          h: 0,
          speed: cruise,
          activity: 'driving',
        }
      },
    }

    const student = {
      ...actorLabels,
      id: 'walker',
      kind: 'student',
      pose(t: number) {
        return {
          x: 0,
          y: -8 + 2 * t,
          h: Math.PI / 2,
          speed: 2,
          activity: 'walking',
        }
      },
    }

    const sim = trafficController([vehicle, student])
    let [last] = sim.at(0)

    let stopped = false,
      restarted = false

    const dt = 0.05

    for (let frame = 1; frame <= 320; frame++) {
      const [p, person] = sim.at(frame * dt)

      expect(Math.abs(p.speed - last.speed)).toBeLessThanOrEqual(
        3.5 * dt + 1e-6,
      )
      expect(p.x - last.x).toBeCloseTo(((p.speed + last.speed) * dt) / 2, 3)
      expect(bodiesMeet(p, size, person, [0.31, 0.31])).toBe(false)
      expect(person.y).toBeCloseTo(-8 + 2 * frame * dt)
      if (p.speed === 0 && p.activity === 'yielding') {
        expect(p.x + size[0]).toBeLessThan(0)
        stopped = true
      }
      if (stopped && p.speed === cruise) restarted = true

      last = p
    }

    expect(stopped).toBe(true)
    expect(restarted).toBe(true)
    expect(last.x).toBeGreaterThan(5)
  },
)

it('为行人减速时仍留足前方静止校车的整段车身', () => {
  const bus = {
    ...actorLabels,
    id: 'following',
    kind: 'shuttle',
    pose: (t: number) => ({
      x: -12 + 4 * t,
      y: 0,
      h: 0,
      speed: 4,
      activity: 'driving',
    }),
  }

  const stopped = {
    ...actorLabels,
    id: 'stopped',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'boarding' }),
  }

  const crossing = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    pose: (t: number) => ({
      x: -6.65,
      y: -3 + t,
      h: Math.PI / 2,
      speed: 1,
      activity: 'walking',
    }),
  }

  const sim = trafficController([bus, stopped, crossing])
  const size: Footprint = [5.75, 1.38]

  for (let i = 0; i <= 100; i++) {
    const [rear, front] = sim.at(i / 20)

    expect(bodiesMeet(rear, size, front, size)).toBe(false)
  }
})

it('物理时刻的浮点尾差不会清零排队时间，过街人仍可绕过停车', () => {
  const bus = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0 }),
  }

  const walker = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    pose: (t: number) => ({ x: 5.3, y: -5 + t, h: Math.PI / 2, speed: 1 }),
  }

  const sim = trafficController([bus, walker])

  let pedestrian

  for (let i = 0; i <= 150; i++) {
    const t = i * 0.15

    sim.at(t)
    pedestrian = sim.at(t + 1e-12)[1]
  }

  expect(pedestrian!.y).toBeGreaterThan(5)
  expect(pedestrian!.x).toBeCloseTo(5.3)
})

it('同车道跟随慢车时持续行驶，旁边车道上的慢车不限制本车', () => {
  const vehicle = (id: string, x: number, y: number, speed: number) => ({
    ...actorLabels,
    id,
    kind: 'car',
    pose: (t: number) => ({
      x: x + speed * t,
      y,
      h: 0,
      speed,
      activity: 'driving',
    }),
  })

  const sim = trafficController([
    vehicle('rear', 0, 0, 5),
    vehicle('next lane', 8, 3, 0.5),
    vehicle('lead', 19, 0, 2),
  ])

  for (let i = 1; i <= 500; i++) {
    const [rear, , front] = sim.at(i / 20)

    expect(rear.speed).toBeGreaterThan(1.9)
    if (i < 25) expect(rear.speed).toBe(5)
    if (i > 360) {
      expect(rear.speed).toBeCloseTo(2, 1)
      expect(front.x - rear.x - 4.4).toBeGreaterThan(2.5)
      expect(front.x - rear.x - 4.4).toBeLessThan(5.5)
    }
  }
})

it('冲突车道已有车辆过路口时，来车在预约区外平顺停下并在清空后起步', () => {
  const gate = { key: 'junction', distance: 50 }

  const vehicle = (id: string, start: number, speed: number, axis: string) => {
    const path = {
      length: 150,
      junctions: [gate],
      at(d: number) {
        return axis === 'east'
          ? { x: d - 50, y: 0, h: 0 }
          : { x: 0, y: d - 50, h: Math.PI / 2 }
      },
    }

    return {
      ...actorLabels,
      id,
      kind: 'car',
      path,
      pose(t: number) {
        const distance = start + speed * t

        return { ...path.at(distance), distance, speed, activity: 'driving' }
      },
    }
  }

  const sim = trafficController([
    vehicle('east', 39, 1, 'east'),
    vehicle('north', 18, 4, 'north'),
  ])

  let last = sim.at(0)[1]
  let waited = false

  for (let i = 1; i <= 700; i++) {
    const [cross, p] = sim.at(i * 0.05)

    expect(bodiesMeet(cross, [2.2, 1.02], p, [2.2, 1.02])).toBe(false)
    expect(p.speed - last.speed).toBeGreaterThanOrEqual(-0.126)
    expect(p.speed - last.speed).toBeLessThanOrEqual(0.081)
    expect(p.y - last.y).toBeCloseTo((p.speed + last.speed) * 0.025, 4)
    if (p.speed === 0) {
      expect(p.y).toBeLessThanOrEqual(-17.2)
      expect(p.activity).toBe('yielding')
      waited = true
    }

    last = p
  }

  expect(waited).toBe(true)
  expect(last.y).toBeGreaterThan(10)
})

it('起点长期被车身占住时，后车等前车清空后才从起点进入车道', () => {
  const slow = {
    ...actorLabels,
    id: 'loading',
    kind: 'shuttle',
    pose: (t: number) => ({
      x: Math.max(0, t - 5) * 4,
      y: 0,
      h: 0,
      speed: t <= 5 ? 0 : 4,
    }),
  }

  const next = {
    ...actorLabels,
    id: 'waiting',
    kind: 'car',
    entryClock: 0,
    pose: (t: number) => ({
      x: 0,
      y: 0,
      h: 0,
      speed: 0,
      activity: 'loading',
      distance: t,
    }),
  }

  const sim = trafficController([slow, next])
  let entered = false

  for (let tick = 0; tick < 110; tick++) {
    const [a, b] = sim.at(tick / 10)

    if (!b.hidden) {
      expect(bodiesMeet(a, [5.75, 1.38], b, [2.2, 1.02])).toBe(false)
      entered = true
    }
  }

  expect(entered).toBe(true)
})

it('校车和配送车在窄弯互等时，小车退回宽处让校车通过', () => {
  const out = new Path(
    [
      [0, -4],
      [8, -4],
      [12, 0],
      [18, 0],
      [22, -4],
      [100, -4],
    ],
    0.8,
  )

  const back = new Path(
    [
      [32, 4],
      [24, 4],
      [20, 0],
      [10, 0],
      [6, 4],
      [-100, 4],
    ],
    0.8,
  )

  const bus = {
    ...actorLabels,
    id: 'coach',
    kind: 'shuttle',
    path: out,
    pose: (t: number) => ({
      ...out.at(t * 2),
      distance: t * 2,
      speed: 2,
      activity: 'driving',
    }),
  }

  const van = {
    ...actorLabels,
    id: 'delivery',
    kind: 'van',
    path: back,
    pose: (t: number) => ({
      ...back.at(t * 1.2),
      distance: t * 1.2,
      speed: 1.2,
      activity: 'driving',
    }),
  }

  const sim = trafficController([bus, van])
  let reversed = false
  let end

  for (let tick = 0; tick <= 450; tick++) {
    const [a, b] = sim.at(tick * 0.1)

    expect(bodiesMeet(a, [5.75, 1.38], b, [2.65, 1.12])).toBe(false)
    reversed ||= b.activity === 'givingWay'
    end = [a.x, b.x]
  }

  expect(reversed, JSON.stringify(end)).toBe(true)
  expect(end![0]).toBeGreaterThan(23)
  expect(end![1]).toBeLessThan(5)
})

it('学生绕过近处车头时，停稳的校车留在原处直到行人走开', () => {
  const bus = {
    ...actorLabels,
    kind: 'shuttle',
    id: 'bus',
    pose: (t: number) => ({ x: t * 3, y: 0, h: 0, speed: 3 }),
  }

  const walker = {
    ...actorLabels,
    kind: 'student',
    id: 'walker',
    pose: (t: number) => ({
      x: 8 + Math.cos(2.5) * t,
      y: -1 + Math.sin(2.5) * t,
      h: 2.5,
      speed: 1,
    }),
  }

  const sim = trafficController([bus, walker])

  let last = -Infinity,
    paused = false

  for (let n = 0; n < 200; n++) {
    const [coach, p] = sim.at(n / 10)

    expect(bodiesMeet(coach, [5.75, 1.38], p, [0.31, 0.31])).toBe(false)
    expect(coach.x).toBeGreaterThanOrEqual(last)
    paused ||= coach.speed === 0
    last = coach.x
  }

  expect(paused).toBe(true)
  expect(last).toBeGreaterThan(14)
})
