import { readCampusGeometry } from './read-campus-geometry'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

it.each([0, 24, 28 * 24])(
  '切到第 %i 天的夜间时，23点前仍有成片行人，过后分批减少',
  (offset) => {
    const actors = makeTraffic(campus)
    const sim = trafficController(actors)

    const walking = (h: number) =>
      sim
        .at(0, offset + h, true)
        .filter(
          (p, i) =>
            actors[i].kind === 'student' &&
            !p.hidden &&
            !p.indoor &&
            p.speed > 0.05,
        ).length

    const evening = [19.5, 21, 22.5, 22.95, 23].map(walking)
    const [late, midnight, one, two] = [23.5, 24, 25, 26].map(walking)

    expect(Math.min(...evening)).toBeGreaterThan(100)
    expect(late).toBeGreaterThan(midnight)
    expect(midnight).toBeGreaterThan(one)
    expect(one).toBeGreaterThan(two)
    expect(two).toBeLessThan(12)
  },
)

it('球场旁晚归的学生沿步道回到邻近宿舍，越过宿舍门槛后才离开室外', () => {
  const actor = makeTraffic(campus).find((a) => a.id === 'student-156')!
  const start = actor.pose(actor.entryClock!)

  expect(start.venue).toBe('桂花篮球场')

  const trip = actor.stopover!(start, 23.5)
  let p = start
  let doorway = false

  for (let i = 0; i < 1000; i++) {
    const next = trip!.step(0.1, false, () => true)

    if (!next) continue

    expect(Math.hypot(p.x - next.x, p.y - next.y)).toBeLessThan(0.18)
    p = next
    if (p.entrance) doorway = true
    if (p.hidden) break
  }

  expect(doorway).toBe(true)
  expect(p.hidden).toBe(true)
  expect(p.venue).toBe('宁静苑4舍')
  expect(trip!.step(0.1, true, () => false)).toBeNull()
  expect(trip!.step(0.1, true, () => true)).toBe(start)
})
