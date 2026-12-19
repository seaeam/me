import { travellerFixture } from './traffic-fixture'
import { it, expect } from 'vitest'
import { pedestrianPriority } from '@/components/cqupt-campus/sim/traffic/crossing-priority'
import {
  bodiesMeet,
  roadBodySizes,
} from '@/components/cqupt-campus/sim/traffic/traffic-bodies'

it('行人临时绕行离开车道后，旧过街预约不再让人车空等', () => {
  const drive = (t: number) => ({ x: -8 + t * 4, y: 0, h: 0, speed: 4 })

  const walk = (t: number) => ({
    x: 0,
    y: -3 + t * 1.5,
    h: Math.PI / 2,
    speed: 1.5,
  })

  const car = {
    actor: { id: 'car', kind: 'car', pose: drive },
    size: roadBodySizes.car,
    pose: drive(0),
    clock: 0,
  }

  const student = {
    actor: { id: 'student', kind: 'student' },
    size: roadBodySizes.student,
    pose: walk(0),
    clock: 0,
  }

  expect(pedestrianPriority(car, student, 1.5, walk, bodiesMeet)).toBe(false)
  expect(
    pedestrianPriority(car, student, 1.5, (t) => walk(-t), bodiesMeet),
  ).toBeNull()
})

it('刚起步时按实际加速预测，行人会提前走出车道就不用持续让行', () => {
  const drive = (t: number) => ({ x: -8 + t * 5, y: 0, h: 0, speed: 5 })

  const car = {
    braking: true,
    actor: { id: 'car', kind: 'car', pose: drive },
    pose: { ...drive(0), speed: 0.24 },
    clock: 0,
    size: roadBodySizes.car,
  }

  const walk = (t: number) => ({
    x: 0,
    y: -1.38 + t * 1.5,
    h: Math.PI / 2,
    speed: 1.5,
  })

  const student = {
    actor: { id: 's', kind: 'student' },
    pose: walk(0),
    size: roadBodySizes.student,
    clock: 0,
  }

  expect(pedestrianPriority(car, student, 1.5, walk, bodiesMeet)).toBeNull()
})

it('借道时按实际车道预判过街冲突，回到原道后清除旧预测', () => {
  const road = { length: 100, at: (x: number) => ({ x, y: 0, h: 0 }) }

  const drive = (t: number) => ({
    ...road.at(25 + 4 * t),
    distance: 25 + 4 * t,
    speed: 4,
  })

  const car = travellerFixture({
    actor: { kind: 'car', pose: drive },
    size: roadBodySizes.car,
  })

  const walker = travellerFixture({
    actor: { kind: 'student' },
    pose: { x: 31, y: -2.9 },
  })

  const priority = () =>
    pedestrianPriority(car, walker, 0, () => walker.pose, bodiesMeet)

  expect(priority()).toBeNull()
  car.overtake = {
    leader: travellerFixture({ actor: { kind: 'cycle' } }),
    road,
    shift: -2.9,
    start: 8,
    end: 54,
    ramp: 10,
  }
  car.pose.y = -2.9
  expect(priority()).toBe(true)
  car.overtake = undefined
  car.pose.y = 0
  expect(priority()).toBeNull()
})
