import { buildingFixture } from './visit-fixture'
import { expect, it } from 'vitest'
import { litWindows } from '@/components/cqupt-campus/world/campus-lighting'
import { selectionStatus } from '@/components/cqupt-campus/sim/simulation'
import {
  acceptsVisits,
  venueActivity,
  venueKind,
} from '@/components/cqupt-campus/data/venues'

const hall = buildingFixture({
  kind: 'building',
  name: '中心食堂',
  id: 'dining',
})

const library = buildingFixture({
  kind: 'building',
  name: '数字图书馆',
  id: 'library',
})

it.each([
  ['guest', '食堂工作人员 1'],
  ['van', '图书馆配送车'],
  ['student', '教学楼里的学生'],
])('%s 的名称包含地点时，详情仍按可移动对象展示', (kind, name) => {
  expect(venueKind({ kind, name, mobile: true })).toBeNull()
})

it('食堂备餐早于图书馆开馆准备，亮窗逐批增加，到七点才接待学生', () => {
  for (const day of [0, 1]) {
    const hours = (minute: number) => 24 * day + 6 + minute / 60

    for (const [place, start, zh, en] of [
      [hall, 30, '备餐中', 'Preparing meals'],
      [library, 45, '准备开馆', 'Preparing to open'],
    ] as const) {
      const light = (m: number) => litWindows(place, hours(m), day, 60)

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
  const mixed = { ...hall, name: '莘莘美食城', groundFloorUse: 'shop' as const }
  const early = 6 + 40 / 60

  expect(litWindows(mixed, early, 0, 60, 1)).toBe(0)
  expect(litWindows(mixed, early, 0, 60, 3)).toBeGreaterThan(0)
  expect(venueActivity(mixed, 0, early, 1).action).toBe('closed')
  expect(venueActivity(mixed, 0, early, 3).action).toBe('mealPrep')

  const preparing = venueActivity(mixed, 0, 6 + 50 / 60, 1)

  expect(selectionStatus(mixed, preparing.action, 'zh')).toBe('营业准备中')
  expect(venueActivity(mixed, 0, 7, 1).action).toBe('shopOpen')
})

it.each([
  [
    library,
    1,
    22,
    '即将闭馆',
    '已闭馆',
    'Library closing soon',
    'Library closed',
  ],
  [
    hall,
    2,
    21,
    '即将收餐',
    '暂停供餐',
    'Meal service ending',
    'Meal service closed',
  ],
  [
    { ...hall, groundFloorUse: 'shop' as const },
    1,
    21,
    '即将打烊',
    '未营业',
    'Shop closing soon',
    'Shop closed',
  ],
])(
  '闭馆、收餐和打烊时，卡片按所选楼层说明服务状态',
  (place, floor, close, closing, closed, closingEn, closedEn) => {
    for (const [hour, zh, en] of [
      [close - 0.1, closing, closingEn],
      [close, closed, closedEn],
      [5, closed, closedEn],
    ] as const) {
      const { action } = venueActivity(place, 0, hour, floor)

      expect(selectionStatus(place, action, 'zh', null, floor)).toBe(zh)
      expect(selectionStatus(place, action, 'en', null, floor)).toBe(en)
    }
  },
)

it.each([
  [hall, '供餐中', 'Serving meals'],
  [library, '开放阅览', 'Open for reading'],
])(
  '营业中的建筑显示本楼服务，访客进出和落座时只改变人物标签',
  (place, zh, en) => {
    const guest = { id: 'guest', kind: 'guest', mobile: true }

    for (const seconds of [0, 12, 23, 31]) {
      const { action } = venueActivity(place, seconds, 12, 1)

      expect(selectionStatus(place, action, 'zh', null, 1)).toBe(zh)
      expect(selectionStatus(place, action, 'en', null, 1)).toBe(en)
    }

    expect(selectionStatus(guest, 'enter', 'zh')).toBe('入场')
    expect(selectionStatus(guest, 'leave', 'en')).toBe('Leaving')
  },
)

it('只有位置说明的建筑没有开放时段、内部活动或预约', () => {
  const outline = {
    kind: 'building',
    name: '',
    use: 'university',
    description: ['九教北侧建筑 · 7', 'Building north of Hall 9 · 7'],
  }

  expect(venueKind(outline)).toBeNull()
  expect(acceptsVisits(10, outline, 1)).toBe(false)
  expect(venueActivity(outline, 12, 10, 1)).toMatchObject({
    open: false,
    action: null,
  })
})
