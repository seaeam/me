import { expect, it } from 'vitest'
import { litWindows } from '../campus-lighting'
import { selectionStatus } from '../simulation'
import { acceptsVisits, venueActivity, venueKind } from '../venues'

const hall = { kind: 'building', name: '中心食堂', id: 'dining' }
const library = { kind: 'building', name: '数字图书馆', id: 'library' }

it.each([
  ['guest', '食堂工作人员 1'],
  ['van', '图书馆配送车'],
  ['student', '教学楼里的学生'],
])('%s 的名称包含地点时，详情仍按可移动对象展示', (kind, name) => {
  expect(venueKind({ kind, name, mobile: true })).toBeNull()
})

it('食堂备餐早于图书馆开馆准备，亮窗逐批增加，到七点才接待学生', () => {
  for (const day of [0, 1]) {
    const hours = (minute) => 24 * day + 6 + minute / 60

    for (const [place, start, zh, en] of [
      [hall, 30, '备餐中', 'Preparing meals'],
      [library, 45, '准备开馆', 'Preparing to open'],
    ]) {
      const light = (m) => litWindows(place, hours(m), day, 60)

      expect(light(start)).toBe(0)
      expect(light(start + 5)).toBeGreaterThan(0)
      expect(light(start + 5)).toBeLessThan(light(start + 10))
      expect(light(start + 10)).toBeLessThan(light(60))
      expect(light(60)).toBe(light(90))

      const civil = hours(start + 5)
      const state = venueActivity(place, 8, civil, 1)

      expect(state.open).toBe(false)
      expect(acceptsVisits(civil, place)).toBe(false)
      expect(selectionStatus(place, state.action, 'zh')).toBe(zh)
      expect(selectionStatus(place, state.action, 'en')).toBe(en)
      expect(acceptsVisits(hours(60), place)).toBe(true)
    }

    expect(litWindows(library, hours(40), day, 60)).toBe(0)
    expect(litWindows(hall, hours(40), day, 60)).toBeGreaterThan(0)
  }
})

it('莘莘美食城楼上备餐时，一楼超市仍未亮灯', () => {
  const mixed = { ...hall, name: '莘莘美食城', groundFloorUse: 'shop' }
  const early = 6 + 40 / 60

  expect(litWindows(mixed, early, 0, 60, 1)).toBe(0)
  expect(litWindows(mixed, early, 0, 60, 3)).toBeGreaterThan(0)
  expect(venueActivity(mixed, 0, early, 1).action).toBe('closed')
  expect(venueActivity(mixed, 0, early, 3).action).toBe('mealPrep')

  const preparing = venueActivity(mixed, 0, 6 + 50 / 60, 1)

  expect(selectionStatus(mixed, preparing.action, 'zh')).toBe('营业准备中')
  expect(venueActivity(mixed, 0, 7, 1).action).toBe('shopOpen')
})
