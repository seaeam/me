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
