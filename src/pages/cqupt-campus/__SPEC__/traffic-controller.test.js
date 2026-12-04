import { expect, it } from 'vitest'
import { bodiesMeet, trafficController } from '../traffic-controller'

it.each([
  ['shuttle', [5.75, 1.38]],
  ['van', [2.65, 1.12]],
  ['car', [2.2, 1.02]],
  ['cycle', [0.96, 0.35]],
])('%s 预见学生横穿时逐步制动，行人先通过，再从静止逐步提速', (kind, size) => {
  const cruise = 4

  const vehicle = {
    id: 'vehicle',
    kind,
    pose(t) {
      return {
        x: -size[0] - 11 + t * cruise,
        y: 0,
        h: 0,
        speed: cruise,
        activity: 'driving',
      }
    },
  }

  const student = {
    id: 'walker',
    kind: 'student',
    pose(t) {
      return {
        x: 0,
        y: -3.8 + t,
        h: Math.PI / 2,
        speed: 1,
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

    expect(Math.abs(p.speed - last.speed)).toBeLessThanOrEqual(3.5 * dt + 1e-6)
    expect(p.x - last.x).toBeCloseTo(((p.speed + last.speed) * dt) / 2, 3)
    expect(bodiesMeet(p, size, person, [0.31, 0.31])).toBe(false)
    expect(person.y).toBeCloseTo(-3.8 + frame * dt)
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
})

it('为行人减速时仍留足前方静止校车的整段车身', () => {
  const bus = {
    id: 'following',
    kind: 'shuttle',
    pose: (t) => ({
      x: -12 + 4 * t,
      y: 0,
      h: 0,
      speed: 4,
      activity: 'driving',
    }),
  }

  const stopped = {
    id: 'stopped',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'boarding' }),
  }

  const crossing = {
    id: 'walker',
    kind: 'student',
    pose: (t) => ({
      x: -6.65,
      y: -3 + t,
      h: Math.PI / 2,
      speed: 1,
      activity: 'walking',
    }),
  }

  const sim = trafficController([bus, stopped, crossing])
  const size = [5.75, 1.38]

  for (let i = 0; i <= 100; i++) {
    const [rear, front] = sim.at(i / 20)

    expect(bodiesMeet(rear, size, front, size)).toBe(false)
  }
})

it('前方转弯会扫过人行路线时提前停车，让学生连续走过车头', () => {
  const cruise = 4.5

  const car = {
    id: 'car',
    kind: 'car',
    pose(t) {
      const along = t * cruise
      const angle = Math.min(Math.PI / 2, Math.max(0, (along - 2) / 4))

      return {
        x: 4 * (1 - Math.cos(angle)) + Math.max(0, along - 2 - 2 * Math.PI),
        y: -Math.min(2, along) - 4 * Math.sin(angle),
        h: angle - Math.PI / 2,
        speed: cruise,
        activity: 'driving',
      }
    },
  }

  const walker = {
    id: 'walker',
    kind: 'student',
    pose: (t) => ({
      x: 2,
      y: -8.3 + 1.52 * t,
      h: Math.PI / 2,
      speed: 1.52,
      activity: 'walking',
    }),
  }

  const sim = trafficController([car, walker])
  let stopped = false
  let vehicle

  for (let tick = 0; tick <= 200; tick++) {
    const t = tick * 0.05
    const [p, student] = sim.at(t)

    expect(student.y).toBeCloseTo(walker.pose(t).y, 3)
    expect(student.x).toBeCloseTo(2, 3)
    expect(bodiesMeet(p, [2.2, 1.02], student, [0.31, 0.31])).toBe(false)
    expect(p.activity).not.toBe('givingWay')
    if (p.speed === 0) stopped = true

    vehicle = p
  }

  expect(stopped).toBe(true)
  expect(vehicle.x).toBeGreaterThan(5)
})

it.each([
  ['车头', 5.3],
  ['车尾', -5.3],
  ['车身中段', 0.2],
])('学生横穿时遇到已停稳的校车%s，能从近端绕过并回到原路', (_, x) => {
  const parked = {
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'boarding' }),
  }

  const walker = {
    id: 'walker',
    kind: 'student',
    pose: (t) => ({
      x,
      y: -5 + t,
      h: Math.PI / 2,
      speed: 1,
      activity: 'walking',
    }),
  }

  const sim = trafficController([parked, walker])
  let last
  let crossed = false

  for (let i = 0; i <= 700; i++) {
    const [bus, p] = sim.at(i * 0.05)

    expect(bodiesMeet(bus, [5.75, 1.38], p, [0.31, 0.31])).toBe(false)
    if (last) expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.08)
    if (Math.abs(p.y) < 0.5 && Math.sign(x) * p.x > 5.75) crossed = true

    last = p
  }

  expect(crossed).toBe(true)
  expect(last.y).toBeGreaterThan(5)
  expect(last.x).toBeCloseTo(x)
})

it('物理时刻的浮点尾差不会清零排队时间，过街人仍可绕过停车', () => {
  const bus = {
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0 }),
  }

  const walker = {
    id: 'walker',
    kind: 'student',
    pose: (t) => ({ x: 5.3, y: -5 + t, h: Math.PI / 2, speed: 1 }),
  }

  const sim = trafficController([bus, walker])

  let pedestrian

  for (let i = 0; i <= 150; i++) {
    const t = i * 0.15

    sim.at(t)
    pedestrian = sim.at(t + 1e-12)[1]
  }

  expect(pedestrian.y).toBeGreaterThan(5)
  expect(pedestrian.x).toBeCloseTo(5.3)
})
