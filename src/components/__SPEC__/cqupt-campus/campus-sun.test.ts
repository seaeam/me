import { expect, it } from 'vitest'
import { campusDay } from '@/components/cqupt-campus/sim/simulation'

// The model opens on Friday, 4 December 2026 at 10:00 China Standard Time.
const firstDate = Date.UTC(2026, 11, 4)

function clockAt(date: string, hour: number) {
  const days = (Date.parse(date + 'T00:00:00Z') - firstDate) / 86400000
  const clock = campusDay()

  clock.tick((days * 24 + hour - 10) * 15)

  return clock
}

it('重庆冬季日落时天色渐暗，日落后的民用暮光结束时路面全暗', () => {
  const clock = clockAt('2026-12-04', 17)

  expect(clock.darkness()).toBe(0)
  clock.tick(54 / 4)
  expect(clock.darkness()).toBeCloseTo(0.5, 1)
  clock.tick(27 / 4)
  expect(clock.darkness()).toBe(1)
})

it('跨年后的夏至比冬季早亮晚暗，暂停和快进仍按同一个当地日期计时', () => {
  for (const hour of [6.5, 19]) {
    expect(clockAt('2026-12-05', hour).darkness()).toBe(1)
    expect(clockAt('2027-06-21', hour).darkness()).toBe(0)
  }

  const clock = clockAt('2026-12-05', 7 + 34 / 60)

  expect(clock.darkness()).toBeCloseTo(0.5, 1)
  expect(clock.weather().fog).toBeGreaterThan(0.85)
  clock.toggle()

  const held = clock.darkness()

  clock.tick(20)
  expect(clock.darkness()).toBe(held)
  clock.skip()
  clock.tick(2)
  expect(clock.darkness()).toBe(0)
})

// Independent sunrise-sunset.org ephemerides at 29.532 N, 106.6042 E (UTC+8).
it.each([
  ['2027-06-21', 5 + 54 / 60, 19 + 56 / 60],
  ['2028-02-29', 7 + 20 / 60, 18 + 52 / 60],
])('%s 的日出和日落落在晨昏渐变中点', (date, sunrise, sunset) => {
  for (const hour of [sunrise, sunset])
    expect(clockAt(date, hour).darkness()).toBeCloseTo(0.5, 1)
})
