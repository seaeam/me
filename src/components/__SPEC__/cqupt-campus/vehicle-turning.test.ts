import { actorLabels } from './traffic-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import {
  bodiesMeet,
  roadBodySizes,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'

it('校车从静止慢速驶入实际弯道时，车角保持净空，行人走开后继续前进', () => {
  const geo = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    geo('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    geo('atlas'),
  )

  const route = requiredFixture(
    makeTraffic(campus).find((a) => a.id === 'shuttle-3'),
  )

  const clock = 123.6060701372

  const bus = {
    ...actorLabels,
    id: route.id,
    kind: 'shuttle',
    cruiseForDay: () => 0.8,
    pose(t: number) {
      const p = route.pose(clock + t)

      return t === 0 ? { ...p, speed: 0 } : p
    },
  }

  const student = {
    ...actorLabels,
    id: 'student-70',
    kind: 'student',
    pose(t: number) {
      return {
        x: -349.048607 + Math.max(0, t - 1.5) * 1.52,
        y: -112.473839,
        h: t < 1.5 ? 1.58961 : 0,
        speed: t < 1.5 ? 0 : 1.52,
      }
    },
  }

  const sim = trafficController([bus, student])
  const start = bus.pose(0)
  let last = start

  for (let n = 0; n <= 80; n++) {
    const [vehicle, walker] = sim.at(0.15 * n)

    expect(
      bodiesMeet(vehicle, roadBodySizes.shuttle, walker, roadBodySizes.student),
    ).toBe(false)
    expect(Math.hypot(vehicle.x - last.x, vehicle.y - last.y)).toBeLessThan(
      0.22,
    )
    last = vehicle
  }

  expect(last.roadAlong! - start.roadAlong!).toBeGreaterThan(5)
})
