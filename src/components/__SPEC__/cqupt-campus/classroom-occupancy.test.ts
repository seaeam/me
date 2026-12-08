import { expect, it } from 'vitest'
import { seatingGroups } from '@/components/cqupt-campus/data/campus-population'

it('大教学楼至少半数教室有课，各层轮换普通教室并保留可定位的特色教室', () => {
  const classrooms = Array.from({ length: 27 }, (_, i) => ({
    room: i,
    seats: [],
  }))

  const room = { seats: [], classrooms, teachingRoom: [[0, 0]] }
  const first = seatingGroups(room, 0)
  const second = seatingGroups(room, 1)

  for (const groups of [first, second]) {
    expect(groups.length).toBeGreaterThanOrEqual(14)
    expect(new Set(groups).size).toBe(groups.length)
    expect(groups).toContain(classrooms[0])
  }

  expect(second).not.toEqual(first)
})
