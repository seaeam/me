import { expect, it } from 'vitest'
import { bodiesMeet } from '../traffic-controller'
import { walkingSpace } from '../walking-space'

it('同时恢复的离站乘客在各自步道错开落脚，随后都能继续走', () => {
  const bus = {
    actor: { id: 'coach', kind: 'shuttle' },
    clock: 0,
    pose: { hidden: true },
  }

  const route = { length: 42, at: (distance) => ({ x: distance, y: 0, h: 0 }) }

  const pose = () => ({
    ...route.at(12),
    route,
    distance: 12,
    activity: 'fromShuttle',
    speed: 1.3,
  })

  const people = [1, 2, 3].map((id) => ({
    actor: { id, kind: 'rider', vehicleId: 'coach', shuttleTrip: {}, pose },
    pose: pose(),
  }))

  const space = walkingSpace(people, [], new Map([['coach', bus]]), bodiesMeet)

  space.board(0, true, 10)

  const first = people.map((t) => t.pose.x)

  for (let i = 0; i < people.length; i++) {
    expect(people[i].pose.hidden).toBeFalsy()
    for (let j = 0; j < i; j++)
      expect(Math.abs(first[i] - first[j])).toBeGreaterThan(0.62)
  }

  for (let i = 0; i < 30; i++) space.board(0.15, false, 10)

  for (const [i, t] of people.entries())
    expect(t.pose.x - first[i]).toBeGreaterThan(3)
})

it.each([
  [4, 1, true],
  [1, 2, false],
])(
  '返场学生以 %s 米每秒的来车与 %s 米每秒的步速比较过街优先权',
  (drive, walk, wait) => {
    const path = {
      length: 30,
      at: (d) => ({ x: 0, y: d - walk * 2.5, h: Math.PI / 2 }),
    }

    const runner = { actor: { id: 'runner', kind: 'runner' } }

    const car = {
      actor: {
        id: 'car',
        kind: 'car',
        pose: (t) => ({ x: drive * (t - 2.5), y: 0, h: 0, speed: drive }),
      },
      clock: 0,
      size: [2.2, 1.02],
    }

    car.pose = car.actor.pose(0)

    const space = walkingSpace([runner], [car], new Map(), bodiesMeet)

    const pose = {
      ...path.at(0),
      walkingHome: true,
      route: path,
      distance: 0,
      speed: walk,
    }

    space.place(0, pose)
    expect(
      space.canWalk(0, { ...pose, ...path.at(0.05), distance: 0.05 }),
    ).toBe(!wait)
    expect(Boolean(space.crossing(car, car.actor.pose(0.05)))).toBe(!wait)
  },
)

it('已经到达楼前的人保留当前位置，旧行程不会占用未来交叉口', async () => {
  const { yieldsAtCrossing } = await import('../crossing-priority')

  const vehicle = {
    actor: {
      id: 'car',
      kind: 'car',
      pose: (t) => ({ x: -4 + 1.5 * t, y: 0, h: 0, speed: 1.5 }),
    },
    clock: 0,
    size: [2.2, 1.02],
  }

  vehicle.pose = vehicle.actor.pose(0)

  const walker = {
    actor: {
      id: 'student',
      kind: 'student',
      pose: (t) => ({ x: 0, y: -3 + 2 * t, h: Math.PI / 2, speed: 2 }),
    },
    offDuty: true,
    clock: 0,
    size: [0.31, 0.31],
    offset: [0, 0],
    pose: { x: 0, y: -3, h: Math.PI / 2, speed: 0, activity: 'arrived' },
  }

  expect(yieldsAtCrossing(walker, vehicle, bodiesMeet)).toBe(false)
  expect(yieldsAtCrossing(vehicle, walker, bodiesMeet)).toBe(false)
})
