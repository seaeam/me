import { buildingFixture } from './visit-fixture'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { expect, it } from 'vitest'
import { venueActivity } from '@/components/cqupt-campus/data/venues'
import { admits } from '@/components/cqupt-campus/sim/attendance'
import { litWindows } from '@/components/cqupt-campus/world/campus-lighting'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { visitFixture } from './visit-fixture'

const hall = buildingFixture({
  kind: 'building',
  name: '第九教学楼',
  id: 'teaching',
})

const at = (h: number, m: number) => h + m / 60

it('教室按十二节课的起止分钟切换上课、短课间和换课', () => {
  const starts: Coordinate[] = [
    [8, 0],
    [8, 55],
    [10, 15],
    [11, 10],
    [14, 0],
    [14, 55],
    [16, 15],
    [17, 10],
    [19, 0],
    [19, 55],
    [20, 50],
    [21, 45],
  ]

  for (const [index, [h, m]] of starts.entries()) {
    const start = at(h, m)

    expect(venueActivity(hall, 0, start)).toMatchObject({
      action: 'class',
      period: { number: index + 1 },
    })
    expect(venueActivity(hall, 0, start + 44.99 / 60).action).toBe('class')
    expect(venueActivity(hall, 0, start + 45 / 60).action).not.toBe('class')
  }

  expect(venueActivity(hall, 0, at(8, 50)).action).toBe('shortBreak')
  expect(venueActivity(hall, 0, at(10, 0))).toMatchObject({
    action: 'break',
    period: { number: 3 },
  })
  expect(venueActivity(hall, 0, at(12, 30)).action).toBe('midday')
  expect(venueActivity(hall, 0, at(18, 15)).action).toBe('supper')
})

it('学生换楼集中在长课间、饭点和上课前，短课间外出较少', () => {
  const n = (h: number, m: number) =>
    Array.from({ length: 100 }, (_, i) =>
      admits({ kind: 'student', service: { rank: (i + 0.5) / 100 } }, at(h, m)),
    ).filter(Boolean).length

  expect(n(9, 44)).toBeGreaterThan(n(8, 49))
  expect(n(10, 12)).toBeGreaterThan(n(10, 35))
  expect(n(11, 58)).toBeGreaterThan(n(12, 43))
  expect(n(17, 58)).toBeGreaterThan(n(18, 24))
  expect(n(21, 43)).toBeLessThan(n(10, 12))
})

it('学生在两节连堂之间留座休息，大课间才走出教室', () => {
  const { visitor: student } = visitFixture()
  const sim = trafficController([student])
  let seated = sim.at(0, at(8, 30))[0]

  for (let t = 0.25; t <= 45; t += 0.25) seated = sim.at(t, at(8, 30))[0]

  expect(seated.seated).toBe(true)

  const [rest] = sim.at(45.5, at(8, 49))

  expect(rest).toMatchObject({
    x: seated.x,
    y: seated.y,
    seated: true,
    activity: 'shortBreak',
  })
  expect(sim.at(46, at(9, 15))[0]).toMatchObject({
    seated: true,
    activity: 'class',
  })
  expect(sim.at(46.5, at(9, 41))[0]).toMatchObject({
    seated: false,
    activity: 'leave',
  })
})

it('有末节晚课的教学楼留灯至下课，散场后熄灯，同一时间其他楼已关闭', () => {
  const earlier = { ...hall, name: '第二教学楼' }

  for (const minute of [0, 29]) {
    expect(venueActivity(hall, 0, at(22, minute)).action).toBe('class')
    expect(litWindows(hall, at(22, minute), 0, 100)).toBeGreaterThan(0)
    expect(litWindows(earlier, at(22, minute), 0, 100)).toBe(0)
  }

  expect(venueActivity(hall, 0, at(22, 30)).action).toBe('closing')
  expect(venueActivity(hall, 0, at(22, 45)).open).toBe(false)
  expect(litWindows(hall, at(22, 45), 0, 100)).toBe(0)
})

it('暂停时跳过课铃，座位上的学生也立即显示短课间', () => {
  const { visitor: student } = visitFixture()
  const sim = trafficController([student])
  let seated = sim.at(0, at(8, 30))[0]

  for (let t = 0.25; t <= 45; t += 0.25) seated = sim.at(t, at(8, 30))[0]

  expect(seated).toMatchObject({ seated: true, activity: 'class' })

  const [rest] = sim.at(45, at(8, 50))

  expect(rest).toMatchObject({
    seated: true,
    x: seated.x,
    y: seated.y,
    activity: 'shortBreak',
  })
})
