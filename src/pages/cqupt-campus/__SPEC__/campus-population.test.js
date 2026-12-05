// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { configure } from '../../post/components/factory-yard/platform'
import { makeCampus } from '../model'
import { admits } from '../attendance'
import { venueActivity } from '../venues'
import { positionOccupant } from '../indoor-occupants'
import { simulationDate } from '../teaching-day'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: () => ({ width: 10 }),
      fillText() {},
      clearRect() {},
    }),
  }),
})

const { makeBuilding, openSection } = await import('../architecture')

const data = (name) =>
  JSON.parse(readFileSync('public/media/cqupt-campus/' + name + '.geojson'))

const campus = makeCampus(
  data('campus'),
  readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
  data('atlas'),
)

const hall = campus.buildings.find((p) => p.name === '第五教学楼')

const morning = (month, day) =>
  (Date.UTC(2027, month - 1, day) - simulationDate) / 3600000 + 10.5

it('元旦和调休周日分别采用假日自习与工作日排课', () => {
  expect(venueActivity(hall, 0, morning(1, 1), 1).action).toBe('selfStudy')
  expect(venueActivity(hall, 0, morning(1, 31), 1).action).toBe('class')
})

it('同一时段的普通步行人数随工作日、周末、节日逐级减少', () => {
  const walkers = Array.from({ length: 100 }, (_, i) => ({
    kind: 'student',
    service: { rank: i / 100 },
  }))

  const count = (h) => walkers.filter((p) => admits(p, h)).length

  expect(count(10.5)).toBeGreaterThan(count(34.5))
  expect(count(34.5)).toBeGreaterThan(count(morning(1, 1)))
  expect(count(morning(1, 1))).toBeGreaterThan(0)
})

it('教学楼按多间教室安排同层学生，每人使用自己的座位', () => {
  const b = makeBuilding(hall, campus.elevation)

  openSection(b, true)

  const people = b.section.visitors.filter((s) => s.floor === 1)
  const present = people.filter((s) => !positionOccupant(s, b, 0, 10.5).hidden)

  expect(present.length).toBeGreaterThan(24)
  expect(new Set(present.map((s) => s.seat)).size).toBe(present.length)
  expect(present.every((s) => b.section.seats.includes(s.seat))).toBe(true)
})

it('图书馆按阅览座位配置读者，节日仍有读者，闭馆后清空', () => {
  const place = campus.buildings.find((p) => /图书馆/.test(p.name))
  const b = makeBuilding(place, campus.elevation)

  openSection(b, true)

  const readers = b.section.visitors.filter((s) => s.floor === 1)

  const count = (h) =>
    readers.filter((s) => !positionOccupant(s, b, 12, h).hidden).length

  expect(count(10.5)).toBeGreaterThan(12)
  expect(count(morning(1, 1))).toBeGreaterThan(0)
  expect(count(morning(1, 1))).toBeLessThan(count(10.5))
  expect(count(22)).toBe(0)
})

it('在暂停时切换日期类型，保留时刻并同步日历和课表', async () => {
  const { campusDay } = await import('../simulation')
  const day = campusDay()

  day.tick(7.5)
  day.toggle()
  expect(day.cycleDay).toBeTypeOf('function')
  for (const civil of [34.5, morning(1, 1), 10.5]) {
    day.cycleDay()
    expect(day.civilHours()).toBeCloseTo(civil)
    expect(day.clock()).toBe('10:30')
    expect(day.paused).toBe(true)
  }
})

it('留校住户分批回寝，晚饭高峰前后食堂人数逐步变化', async () => {
  const { indoorAttendance } = await import('../campus-population')

  const count = (kind, hour) =>
    Array.from({ length: 48 }, (_, i) => (i + 0.5) / 48).filter((rank) =>
      indoorAttendance(kind, rank, 'workday', hour),
    ).length

  expect(count('dorm', 18)).toBeGreaterThan(count('dorm', 16))
  expect(count('dorm', 21)).toBeGreaterThan(count('dorm', 18))
  expect(count('lunch', 17.25)).toBeGreaterThan(count('lunch', 16))
  expect(count('lunch', 18)).toBeGreaterThan(count('lunch', 17.25))
})
