import { expect, it, vi } from 'vitest'
import { admits } from '@/components/cqupt-campus/sim/attendance'
import * as teachingDay from '@/components/cqupt-campus/sim/teaching-day'

it('同一时刻的学生共用一份课表需求，倒拨至另一节课后再按个人分数放行', () => {
  const ranks = [0.01, 0.4, 0.995]

  const attend = (civil: number) =>
    ranks.map((rank) => admits({ kind: 'student', service: { rank } }, civil))

  const bell = vi.spyOn(teachingDay, 'bellAt')

  try {
    expect(attend(10.51)).toEqual([true, false, false])
    expect(bell).toHaveBeenCalledTimes(1)
    expect(attend(10.1)).toEqual([true, true, false])
    expect(bell).toHaveBeenCalledTimes(2)
  } finally {
    bell.mockRestore()
  }
})

it('白天有足够的车辆，工作日早高峰和同一时刻的跨日车流各有变化', () => {
  const cars = Array.from({ length: 200 }, (_, i) => ({
    worldSeed: 'ridge',
    kind: 'car',
    id: 'car-' + i,
    service: { rank: (i + 0.5) / 200 },
  }))

  const active = (time: number) => cars.filter((car) => admits(car, time))

  expect(active(10).length).toBeGreaterThan(85)
  expect(active(8).length).toBeGreaterThan(active(10).length)
  expect(active(10)).not.toEqual(active(10 + 7 * 24))
  expect(active(2).length).toBeLessThan(4)
})

it('同一节课的路人有固定通勤者，也有换日后改行程的人', () => {
  const group = Array.from({ length: 400 }, (_, i) => ({
    kind: 'student',
    worldSeed: 'winter',
    id: 'foot-' + i,
    service: { rank: (i + 0.5) / 400 },
  }))

  const roster = (day: number) =>
    group.filter((a) => admits(a, day * 24 + 10.5))

  const a = roster(0),
    b = roster(7)

  expect(a.filter((w) => !b.includes(w)).length).toBeGreaterThan(
    a.length * 0.25,
  )
  expect(a.filter((w) => b.includes(w)).length).toBeGreaterThan(a.length * 0.15)
  expect(roster(0)).toEqual(a)
})
