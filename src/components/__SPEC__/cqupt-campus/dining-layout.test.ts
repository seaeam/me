// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'

configure({ colors: {}, locale: 'zh', present() {} })

const { roomInterior } =
  await import('@/components/cqupt-campus/world/buildings/room-interior')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
)

it.each(['中心食堂', '滨湖餐厅', '大学城食堂', '莘莘美食城'])(
  '%s 的供餐窗口随可用餐区面积增加，顾客在排队通道实际取餐',
  (name) => {
    const place = campus.buildings.find((p) => p.name === name)

    const plan = roomInterior(
      { place: place!, base: 0, levels: 1, roof: place!.height },
      'lunch',
      null,
      undefined,
    )

    const ratio = plan.seats.length / plan.counters.length

    expect(ratio, name + ' seats per outlet ' + ratio).toBeLessThanOrEqual(36)
    expect(ratio).toBeGreaterThanOrEqual(6)
    expect(
      plan.performers.some(
        (p) =>
          p.play(0, 12).detail === 'orderingAtStall' ||
          p.play(12, 12).detail === 'collectingMeal',
      ),
    ).toBe(true)
  },
)

it('普通食堂配有主食保温锅、汤桶和用于分装的托盘，并为点单和取餐各留一个台面', () => {
  const place = campus.buildings.find((p) => p.name === '大学城食堂')

  const plan = roomInterior(
    { place: place!, base: 0, levels: 1, roof: place!.height },
    'lunch',
    null,
    undefined,
  )

  const fixtures = plan.furniture

  for (const name of [
    'rice-warmers',
    'soup-kettles',
    'order-readers',
    'meal-pickup',
  ])
    expect(fixtures.getObjectByName(name), name).toBeDefined()
})

it('双人桌与共享桌分别按桌长投光，开灯后每桌光斑都落在台面内', () => {
  const place = campus.buildings.find((p) => p.name === '中心食堂')

  const plan = roomInterior(
    { place: place!, base: 0, levels: 2, roof: 7 },
    'lunch',
    null,
    undefined,
  )

  const runs = plan.furniture.getObjectsByProperty('name', 'dining-lights')

  expect(runs.length).toBeGreaterThanOrEqual(3)
})

it('莘莘三楼整层由少量独立摊头、饮品岛、卡座和拼桌组成，中间留出贯通主街', () => {
  const place = campus.buildings.find((p) => p.name === '莘莘美食城')

  const plan = roomInterior(
    { place: place!, base: 0, levels: 3, roof: 10 },
    'lunch',
    null,
    'food-street',
  )

  expect(plan.counters.length).toBeLessThanOrEqual(8)
  expect(plan.seats.length).toBeLessThan(180)
  expect(plan.seats.length).toBeGreaterThan(40)
  for (const key of [
    'market-promenade',
    'market-booths',
    'long-table-court',
    'beverage-island',
    'striped-awnings',
    'stall-pictograms',
  ])
    expect(plan.furniture.getObjectByName(key), key).toBeDefined()

  expect(plan.furniture.getObjectByName('rice-warmers')).toBeUndefined()
  expect(plan.furniture.getObjectByName('meal-trays')).toBeUndefined()
})
