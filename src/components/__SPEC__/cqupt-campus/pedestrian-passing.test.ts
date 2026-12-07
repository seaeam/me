import { expect, it } from 'vitest'
import type { Traveller } from '@/components/cqupt-campus/sim/traffic/actor-types'
import {
  pedestrianPassing,
  walkingVelocity,
} from '@/components/cqupt-campus/sim/traffic/pedestrian-passing'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'

function student(id: string, direction: number, lane = 0) {
  return {
    id,
    kind: 'student',
    name: '行人',
    english: 'Walker',
    mobile: true,
    pose: (t: number) => ({
      x: direction * (t - 4),
      y: lane,
      h: direction > 0 ? 0 : Math.PI,
      speed: 1,
    }),
  }
}

it('迎面交会时按实际脚步位移报速', () => {
  const sim = trafficController([student('a', 1), student('b', -1)])
  let [previous] = sim.at(0)
  let steps = 0

  for (let tick = 1; tick <= 100; tick++) {
    const [p] = sim.at(tick / 20)

    if (p.activity === 'yielding') {
      const distance = Math.hypot(p.x - previous.x, p.y - previous.y)

      expect(p.speed).toBeCloseTo(distance * 20, 5)
      steps++
    }

    previous = p
  }

  expect(steps).toBeGreaterThan(0)
})

it('与五名并排行人迎面相遇时，全员从人群中走出并回到各自步道', () => {
  const walkers = Array.from({ length: 6 }, (_, i) =>
    student(`walker-${i}`, i ? -1 : 1, i ? (i - 3) * 0.95 : 0),
  )

  const sim = trafficController(walkers)
  let poses = sim.at(0)

  for (let tick = 1; tick <= 320; tick++) {
    poses = sim.at(tick / 20)

    for (let i = 0; i < poses.length; i++) {
      for (const other of poses.slice(i + 1)) {
        expect(
          Math.hypot(poses[i].x - other.x, poses[i].y - other.y),
        ).toBeGreaterThan(0.58)
      }
    }
  }

  for (const [i, p] of poses.entries()) {
    expect(p.y).toBeCloseTo(walkers[i].pose(0).y)
    expect(p.x * (i ? -1 : 1)).toBeGreaterThan(3)
  }
})

it('停步时跳过近邻查询，交会时短暂复用邻居，随即更新', () => {
  const people = [student('a', 1), student('b', -1)].map<Traveller>(
    (actor) => ({
      actor,
      pose: actor.pose(3),
      clock: 3,
      waited: 0,
      offset: [0, 0],
      size: [0.31, 0.31],
    }),
  )

  let students = 0
  let passengers = 0

  const steer = pedestrianPassing(
    walkingVelocity(
      () => {
        students++

        return people
      },
      () => {
        passengers++

        return []
      },
    ),
    () => true,
  )

  const [walker, other] = people
  const next = walker.actor.pose(walker.clock + 0.05)

  steer(walker, { ...next, speed: 0 }, 0.05)
  expect([students, passengers]).toEqual([0, 0])
  expect(steer(walker, next, 0.05)).toBeTruthy()
  expect([students, passengers]).toEqual([1, 1])
  steer(walker, next, 0.05)
  expect([students, passengers]).toEqual([1, 1])
  for (let i = 0; i < 8; i++) steer(walker, next, 0.05)

  expect(students).toBeGreaterThan(1)
  expect(passengers).toBe(students)
  other.pose.hidden = true
  expect(steer(walker, next, 0.05)).toBeNull()

  const previous = students

  expect(steer(walker, next, 0.05)).toBeNull()
  expect([students, passengers]).toEqual([previous + 1, previous + 1])
})

it('刚从场外出现的学生从预定入口进场', () => {
  const actor = student('arriving', 1)

  const walker: Traveller = {
    actor,
    pose: { ...actor.pose(3), hidden: true },
    clock: 3,
    waited: 0,
    offset: [0, 0],
    size: [0.31, 0.31],
  }

  const other = student('leaving', -1)

  const steer = pedestrianPassing(
    walkingVelocity(
      () => [{ actor: other, pose: other.pose(3), size: [0.31, 0.31] }],
      () => [],
    ),
    () => true,
  )

  expect(steer(walker, actor.pose(3.05), 0.05)).toBeNull()
})
