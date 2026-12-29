import { loadCampusModel } from './read-campus-geometry'
import { expect, it } from 'vitest'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'

it('宁静苑两处门阶能排空对向人流，进出的人都能继续走', () => {
  const all = makeTraffic(loadCampusModel())

  const doors = all.flatMap(({ visit }) =>
    visit?.place.entrancePhoto ? [visit] : [],
  )

  const people = all.filter((a) => {
    if (a.sport?.field.use === 'basketball') return true
    if (a.kind !== 'student') return false
    if (doors.includes(a.visit!)) return true

    return [0, a.path!.length].some((d) => {
      const p = a.path!.at(d)

      return doors.some(
        (v) => Math.hypot(p.x - v.door[0], p.y - v.door[1]) < 30,
      )
    })
  })

  const sim = trafficController(people)
  const stopped = new Map<number, number>()
  let crossings = 0

  for (let tick = 0; tick <= 3350; tick++) {
    const onPorch = []

    for (const [i, p] of sim.at(tick * 0.15).entries()) {
      const onSteps =
        people[i].kind !== 'ball' &&
        !p.hidden &&
        doors.some((v) => {
          const x = p.x - v.door[0],
            y = p.y - v.door[1]

          const side = x * v.u[0] + y * v.u[1]
          const forward = x * v.n[0] + y * v.n[1]

          return Math.abs(side) < 1.15 && forward > -v.run && forward < 0.8
        })

      if (onSteps) {
        for (const q of onPorch)
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.58)

        onPorch.push(p)
        if (p.speed > 0.2) crossings++
      }
      if (!onSteps || p.speed > 0.05 || p.activity === 'arrived') {
        stopped.delete(i)
        continue
      }

      const since = stopped.get(i) ?? tick

      stopped.set(i, since)
      expect((tick - since) * 0.15, people[i].id + ' 停滞在门阶').toBeLessThan(
        12,
      )
    }
  }

  expect(crossings).toBeGreaterThan(30)
})
