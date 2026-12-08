// @vitest-environment jsdom
import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { selectionStatus } from '@/components/cqupt-campus/sim/simulation'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: 50 * s.length }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

function cutaway(name: string, properties: Partial<CampusBuilding> = {}) {
  const { place } = visitFixture({ name, ...properties })
  const b = makeBuilding(place, () => 0)

  openSection(b, true)

  return b
}

function actions(b: ReturnType<typeof cutaway>, floor: number) {
  const people = b.section!.visitors.filter((p) => p.floor === floor)
  const seen = new Set()

  for (const person of people)
    for (let t = 0; t < 32; t += 1.5) {
      const pose = positionOccupant(person, b, t, 12)

      if (!pose.hidden)
        seen.add(
          selectionStatus(
            { id: 'visitor', kind: 'guest', mobile: true },
            pose.activity,
            'zh',
            pose,
          ),
        )
    }

  return seen
}

it('雨红莲访客沿临时活动展板看展，再到资料桌翻阅手册', () => {
  const b = cutaway('重庆邮电大学雨红莲')
  const floor = b.section!.floors[0]

  expect(floor.getObjectByName('exhibit-panels')).toBeDefined()
  expect(floor.getObjectByName('programme-table')).toBeDefined()
  expect(floor.getObjectByName('benches')).toBeUndefined()

  const seen = actions(b, 1)

  expect(seen).toContain('观看活动展板')
  expect(seen).toContain('翻阅活动手册')
})

it('宜伦楼首层师生围绕草图答疑，楼上设办公桌和数学建模讨论板', () => {
  const b = cutaway('宜伦楼')
  const [ground, upper] = b.section!.floors

  expect(ground.getObjectByName('consultation-table')).toBeDefined()
  expect(actions(b, 1)).toContain('对照草图讨论')
  expect(upper.getObjectByName('office-desks')).toBeDefined()
  expect(upper.getObjectByName('graph-board')).toBeDefined()
  expect(actions(b, 2)).toContain('在板上推演')
})

it('数字馆的电子阅览席可查数据库、用耳机听资料，仍有纸书和自助借还', () => {
  const b = cutaway('数字图书馆')
  const floor = b.section!.floors[0]

  for (const name of [
    'database-workstations',
    'headphone-docks',
    'periodical-rack',
    'stack-shelves',
    'self-check',
    'shelves',
  ])
    expect(floor.getObjectByName(name), name).toBeDefined()

  const seen = actions(b, 1)

  expect(seen).toContain('查阅电子文献')
  expect(seen).toContain('听有声资料')
  expect(
    cutaway('老图书馆').section!.floors[0].getObjectByName('headphone-docks'),
  ).toBeUndefined()
})

it('莘莘三楼的热食、冷食、饮品摊位环绕共享座区，点单和取餐分开', () => {
  const b = cutaway('莘莘美食城', { groundFloorUse: 'shop' as const })
  const [market, canteen, court] = b.section!.floors

  for (const key of [
    'hot-food-stall',
    'chilled-stall',
    'drink-stall',
    'communal-tables',
    'pickup-shelves',
  ]) {
    expect(court.getObjectByName(key), key).toBeDefined()
    expect(canteen.getObjectByName(key)).toBeUndefined()
    expect(market.getObjectByName(key)).toBeUndefined()
  }

  expect(market.getObjectByName('convenience-store')).toBeDefined()

  const crew = b.section!.visitors.filter((p) => p.floor === 3 && p.counter)

  const directions = new Set(
    crew.map((p) => Math.round(Math.sin(p.seat[2]) + Math.cos(p.seat[2]))),
  )

  expect(directions.size).toBe(2)

  const seen = actions(b, 3)

  expect(seen).toContain('在档口点单')
  expect(seen).toContain('到取餐台领餐')
})

it('公共服务中心有填表、交件与公告区；待办者从填写桌走到窗口', () => {
  const b = cutaway('综合服务中心')
  const floor = b.section!.floors[0]

  expect(floor.getObjectByName('forms-desk')).toBeDefined()
  expect(floor.getObjectByName('service-window')).toBeDefined()
  expect(actions(b, 1)).toContain('递交填写好的表格')
  expect(floor.getObjectByName('notice-board')).toBeDefined()
})

it('宿舍的住户在洗衣和烘干机间取放衣物；数字馆的读者可在自助机前操作', () => {
  const dorm = cutaway('学生宿舍')
  const kiosk = cutaway('数字图书馆', { studentKiosk: true })
  const domestic = actions(dorm, 1)

  expect(domestic).toContain('在洗衣机前取衣')
  expect(domestic).toContain('将衣物放入烘干机')
  expect(actions(kiosk, 1)).toContain('操作学生自助终端')
})

it('雨红莲在展架外还设独立的活动登记桌，有人整理活动资料', () => {
  const b = cutaway('重庆邮电大学雨红莲')

  expect(b.section!.floors[0].getObjectByName('event-signup')).toBeDefined()
  expect(actions(b, 1)).toContain('整理活动资料')
})

it('三楼同一顾客领餐后沿通道走到专用餐位，餐盘落在桌面，闭馆后收走', () => {
  const b = cutaway('莘莘美食城', { groundFloorUse: 'shop' as const })

  const diner = requiredFixture(
    b.section!.visitors.find((p) => p.floor === 3 && p.trayModel),
  )

  const tray = requiredFixture(diner.layer.getObjectByName('pickup-tray'))
  const stages = new Set()

  for (let t = 0; t < 42; t += 0.15) {
    const p = positionOccupant(diner, b, t, 12)

    if (p.detail === 'eatingMeal')
      expect(tray.position.y - b.base).toBeCloseTo(0.76)

    stages.add(p.detail)
    positionOccupant(diner, b, t, 23)
    expect(tray.visible).toBe(false)
  }

  expect(stages).toEqual(expect.objectContaining({ size: 5 }))
  for (const stage of [
    'orderingAtStall',
    'collectingMeal',
    'bringingMeal',
    'eatingMeal',
  ])
    expect(stages).toContain(stage)
})

it('听有声资料的读者戴着耳机，电子文献席读者使用键盘', () => {
  const b = cutaway('数字图书馆')

  const listener = requiredFixture(
    b.section!.visitors.find((p) => p.deskTask === 'listeningAudio'),
  )

  const reader = requiredFixture(
    b.section!.visitors.find((p) => p.deskTask === 'readingDatabase'),
  )

  expect(listener.group.getObjectByName('headphones')).toBeDefined()
  expect(reader.group.getObjectByName('headphones')).toBeUndefined()
})

it('两餐之间只在仍供餐的窗口点单，打烊后所有取餐访客离场', () => {
  const b = cutaway('莘莘美食城', { groundFloorUse: 'shop' as const })

  const shoppers = b.section!.visitors.filter(
    (p) => p.floor === 3 && p.trayModel,
  )

  expect(shoppers.length).toBeGreaterThan(1)
  expect(
    shoppers.filter((p) => !positionOccupant(p, b, 8, 15).hidden),
  ).toHaveLength(1)
  expect(shoppers.every((p) => positionOccupant(p, b, 8, 21).hidden)).toBe(true)
})

it('雨红莲二层有楼梯可达，备展桌和展板存放架与一层参观流线分开', () => {
  const b = cutaway('重庆邮电大学雨红莲', { levels: 2 })
  const [ground, upper] = b.section!.floors

  expect(ground.getObjectByName('stair-flight')).toBeDefined()
  expect(upper.getObjectByName('panel-storage')).toBeDefined()
  expect(ground.getObjectByName('panel-storage')).toBeUndefined()
  expect(actions(b, 2)).toContain('整理布展材料')
})

it('领餐时餐盘连续离开取餐架，落座时送到筷子前的桌边', () => {
  const b = cutaway('莘莘美食城', { groundFloorUse: 'shop' as const })

  const diner = requiredFixture(
    b.section!.visitors.find((p) => p.floor === 3 && p.trayModel),
  )

  const tray = requiredFixture(diner.layer.getObjectByName('pickup-tray'))
  let before

  for (let i = 0; i < 1700; i++) {
    positionOccupant(diner, b, i / 50, 12)
    if (before && tray.visible)
      expect(tray.position.distanceTo(before)).toBeLessThan(0.14)

    before = tray.visible && tray.position.clone()
  }
})

it('三楼非饭点只留一部分员工在岗，饮品摊补杯、冷食摊备盒，还有轮流擦台与核货', () => {
  const b = cutaway('莘莘美食城', { groundFloorUse: 'shop' as const })
  const crew = b.section!.visitors.filter((p) => p.floor === 3 && p.counter)
  const seen = new Set()
  const working = crew.filter((p) => !positionOccupant(p, b, 0, 10).hidden)

  expect(working.length).toBeLessThan(crew.length)
  for (const day of [0, 1, 2, 3])
    for (let t = 0; t < 90; t += 2)
      for (const person of crew) {
        const p = positionOccupant(person, b, t, day * 24 + 10)

        if (p.hidden) continue
        if (['pouringDrink', 'boxingColdDish'].includes(person.specialty!))
          expect(p.detail).not.toBe('stirringFood')

        seen.add(p.detail)
      }

  for (const action of [
    'restockingCups',
    'preparingColdBoxes',
    'checkingStock',
    'wipingCounter',
  ])
    expect(seen, action).toContain(action)

  const drinks = requiredFixture(
    crew.find((p) => p.specialty === 'pouringDrink'),
  )

  positionOccupant(drinks, b, 5, 12)
  expect(drinks.group.getObjectByName('drink-pitcher')).toBeDefined()
})
