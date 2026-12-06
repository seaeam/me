import { expect, it } from 'vitest'
import { bodiesMeet } from '../traffic-controller'
import { walkingSpace } from '../walking-space'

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
