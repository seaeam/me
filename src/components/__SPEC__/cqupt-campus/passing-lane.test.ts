import { it, expect } from 'vitest'
import {
  trafficController,
  bodiesMeet,
  roadBodySizes,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { actorLabels } from './traffic-fixture'
import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'

function run(obstacle = '') {
  const path = {
    length: 180,
    at: (x: number) => ({ x, y: 0, h: 0 }),
    passingOffset: obstacle === 'single' ? undefined : -2.9,
    junctions: obstacle === 'junction' ? [{ key: 'cross', distance: 56 }] : [],
  }

  const actors: CampusActor[] = [
    {
      ...actorLabels,
      kind: 'car',
      id: 'car',
      path,
      pose: (t) => ({
        ...path.at(28 + 4 * t),
        speed: 4,
        distance: 28 + 4 * t,
        activity: 'driving',
      }),
    },
    {
      ...actorLabels,
      kind: 'van',
      id: 'van',
      path,
      pose: () => ({
        ...path.at(50),
        speed: 0,
        distance: 50,
        activity: obstacle === 'queue' ? 'yielding' : 'delivering',
      }),
    },
  ]

  if (obstacle === 'oncoming')
    actors.push({
      ...actorLabels,
      kind: 'car',
      id: 'oncoming',
      pose: (t) => ({
        x: 92 - 5 * t,
        y: -2.9,
        h: Math.PI,
        speed: 5,
        activity: 'driving',
      }),
    })
  if (obstacle === 'merge')
    actors.push({
      ...actorLabels,
      kind: 'car',
      id: 'merge',
      pose: () => ({ x: 64, y: 0, h: 0, speed: 0, activity: 'parkedCar' }),
    })

  const sim = trafficController(actors)
  const poses: ReturnType<typeof sim.at> = []

  for (let tick = 0; tick <= 240; tick++) {
    const [p, q, r] = sim.at(tick * 0.05)

    expect(bodiesMeet(p, roadBodySizes.car, q, roadBodySizes.van)).toBe(false)
    if (r)
      expect(bodiesMeet(p, roadBodySizes.car, r, roadBodySizes.car)).toBe(false)

    const prev = poses.at(-1)

    if (prev) expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(0.26)

    poses.push(p)
  }

  return poses
}

it('双向直道前方有卸货车辆，借道超越并平滑回到原车道', () => {
  const poses = run()

  expect(poses.some((p) => p.y < -2.6 && p.x > 48 && p.x < 52)).toBe(true)
  expect(poses.at(-1)!.x).toBeGreaterThan(69)
  expect(poses.at(-1)!.y).toBeCloseTo(0)
})
it.each(['single', 'junction', 'queue', 'oncoming', 'merge'])(
  '%s 条件不允许借道时在本车道等候',
  (obstacle) => {
    const poses = run(obstacle)

    expect(poses.every((p) => Math.abs(p.y) < 0.01)).toBe(true)
    expect(poses.at(-1)!.x).toBeLessThan(46)
  },
)

it('有足够超车距离时先超过慢行自行车，车尾彻底通过再回到原车道', () => {
  const path = {
    length: 190,
    at: (x: number) => ({ x, y: 0, h: 0 }),
    passingOffset: -2.9,
  }

  const sim = trafficController([
    {
      ...actorLabels,
      id: 'car',
      kind: 'car',
      path,
      pose: (t) => ({
        ...path.at(15 + 5 * t),
        distance: 15 + 5 * t,
        speed: 5,
        activity: 'driving',
      }),
    },
    {
      ...actorLabels,
      id: 'bike',
      kind: 'cycle',
      path,
      pose: (t) => ({
        ...path.at(35 + 2 * t),
        distance: 35 + 2 * t,
        speed: 2,
        activity: 'cycling',
      }),
    },
  ])

  let passed = false

  for (let i = 0; i <= 300; i++) {
    const [car, bike] = sim.at(i * 0.05)

    expect(bodiesMeet(car, roadBodySizes.car, bike, roadBodySizes.cycle)).toBe(
      false,
    )
    if (Math.abs(car.x - bike.x) < 3) expect(car.y).toBeLessThan(-2)
    if (car.x > bike.x + 6 && Math.abs(car.y) < 0.01) passed = true
  }

  expect(passed).toBe(true)
})
