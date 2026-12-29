import { buildingFixture } from './visit-fixture'
import { expect, it } from 'vitest'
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
