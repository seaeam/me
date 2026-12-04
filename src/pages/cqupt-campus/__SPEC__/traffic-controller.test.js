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
