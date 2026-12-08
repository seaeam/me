import { expect, it } from 'vitest'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { visitFixture } from './visit-fixture'

const secondsPerHour = 15

function fromClock(
  student: ReturnType<typeof visitFixture>['visitor'],
  clock: number,
) {
  return {
    ...student,
    entryClock: student.entryClock - clock,
    pose: (t: number) => student.pose(clock + t),
  }
}

function secondsToSeat(student: ReturnType<typeof visitFixture>['visitor']) {
  for (let tick = 0; tick < 1600; tick++) {
    if (student.pose(tick / 20).seated) return tick / 20
  }

  throw Error('示例行程没有到达座位')
}

it.each([
  ['滨湖餐厅', 21, 0],
  ['数字图书馆', 22, 0.04],
  ['第九教学楼', 22.75, 0.04],
])(
  '%s 在出发前核对整段步行与上台阶的时间，清场前仍能抵座的访客正常入内',
  (name, close, slope) => {
    const { visitor: student } = visitFixture({ name }, (x) => slope * x)
    const walker = fromClock(student, student.entryClock)

    if (slope) expect(walker.visit.flight).toBeDefined()

    const travel = secondsToSeat(walker)
    const cutoff = close - 0.25

    for (const margin of [-0.4, 0.4]) {
      const start = cutoff - (travel + margin) / secondsPerHour
      const sim = trafficController([walker])
      let arrived = false
      let visible = false

      for (let tick = 0; tick <= Math.ceil((travel + 1) * 20); tick++) {
        const t = tick / 20
        const [p] = sim.at(t, start + t / secondsPerHour)

        if (!p.hidden) visible = true
        if (!p.hidden && p.seated) arrived = true
      }

      expect(visible).toBe(margin > 0)
      expect(arrived).toBe(margin > 0)
    }
  },
)

it('访客返抵街口后，只在下一趟仍赶得上清场时重新出发', () => {
  const close = 22
  const { visitor: student } = visitFixture({ name: '老图书馆' })
  const walker = fromClock(student, student.entryClock)
  const travel = secondsToSeat(walker)
  const returning = fromClock(student, student.entryClock - 14)
  const start = close - 0.25 - (14 + travel / 2) / secondsPerHour
  const sim = trafficController([returning])
  let completed = false
  let outbound = false

  for (let tick = 0; tick < 750; tick++) {
    const t = tick / 20
    const [p] = sim.at(t, start + t / secondsPerHour)

    if (!p.hidden && p.returning) completed = true
    if (!p.hidden && !p.returning && p.distance! > 0.1) outbound = true
  }

  expect(completed).toBe(true)
  expect(outbound).toBe(false)
})
