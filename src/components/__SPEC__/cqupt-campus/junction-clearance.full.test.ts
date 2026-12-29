import { loadCampusModel } from './read-campus-geometry'
import type { Footprint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { expect, it } from 'vitest'
import {
  bodiesMeet,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'

it.each<[string, [string, number, number][]]>([
  [
    'winter',
    [
      ['car-30', 110.14, 4.85],
      ['car-77', 460.18, 2.72],
      ['shuttle-5', 106.67, 5.5],
    ],
  ],
  [
    'spring',
    [
      ['car-19', 153.5, 5.2],
      ['car-40', 305.44, 3.41],
    ],
  ],
])('%s 路口恢复后已进弯的车先清空，交汇车辆相继通过', (seed, seeds) => {
  // Measured chainages and speeds at the start of the 09:30 campus replay.
  const fleet = makeTraffic(loadCampusModel(seed))

  const actors = seeds.map(([id, start, speed]) => {
    const { kind, path } = fleet.find((a) => a.id === id)!

    return {
      id,
      name: '',
      english: '',
      mobile: true,
      kind,
      path,
      pose(t: number) {
        const distance = start + t * speed

        return { ...path!.at(distance), distance, speed, activity: 'driving' }
      },
    }
  })

  const sizes = actors.map<Footprint>((a) =>
    a.kind === 'shuttle' ? [5.75, 1.38] : [2.2, 1.02],
  )

  const sim = trafficController(actors)
  const start = sim.at(0, 9.5)
  const travelled = actors.map(() => 0)

  for (let tick = 1; tick <= 300; tick++) {
    const time = tick / 20
    const poses = sim.at(time, 9.5 + time / 15)

    for (const [j, p] of poses.entries()) {
      for (let k = 0; k < j; k++)
        expect(bodiesMeet(p, sizes[j], poses[k], sizes[k])).toBe(false)

      travelled[j] = Math.max(
        travelled[j],
        Math.hypot(p.x - start[j].x, p.y - start[j].y),
      )
    }
  }

  for (const metres of travelled) expect(metres).toBeGreaterThan(10)
})

it('恢复到信科路口内的两辆车协商倒车后，原有预约不能让两车反复进退', () => {
  const pair = makeTraffic(loadCampusModel('ridge')).filter((a) =>
    ['shuttle-5', 'car-70', 'car-18'].includes(a.id),
  )

  // This tests the three original trips irrespective of daily dispatch.
  for (const a of pair) if (a.kind === 'car') a.service = { rank: 0.1 }

  const sim = trafficController(pair)
  const first = sim.at(0)

  expect(first.every((p) => !p.hidden)).toBe(true)

  const end = sim.at(32)

  for (const [i, p] of end.entries())
    expect(Math.hypot(p.x - first[i].x, p.y - first[i].y)).toBeGreaterThan(15)
})

it('完整校园货车在校车离开出口后右转，开场连续排队低于 15 秒', () => {
  const actors = makeTraffic(loadCampusModel('ridge'))
  const sim = trafficController(actors)
  const i = actors.findIndex((a) => a.id === 'van-1')

  let longest = 0,
    streak = 0

  for (let tick = 0; tick <= 735; tick++) {
    const p = sim.at(tick * 0.15)[i]

    streak = p.waitingFor && p.speed <= 0.1 ? streak + 1 : 0
    longest = Math.max(longest, streak)
  }

  expect(longest * 0.15).toBeLessThan(15)
}, 30000)
