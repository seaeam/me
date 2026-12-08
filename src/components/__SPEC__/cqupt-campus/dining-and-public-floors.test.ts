// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import type { Building } from '@/components/cqupt-campus/world/buildings/architecture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: s.length * 10 }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const { besideStair } =
  await import('@/components/cqupt-campus/world/buildings/stairs')

const { byDoor } =
  await import('@/components/cqupt-campus/world/buildings/visit-room')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const visits = new Map(
  makeTraffic(campus)
    .filter((a) => a.visit)
    .map((a) => [a.visit!.place.id, a.visit]),
)

function open(name: string) {
  const p = campus.buildings.find((p) => p.name === name)!
  const b = makeBuilding(p, campus.elevation, visits.get(p.id))

  openSection(b, true)
  assert(b.section)

  return b
}

function uses(b: Building, floor: number, action: string) {
  const actors = b.section!.visitors.filter((a) => a.floor === floor)

  for (let time = 0; time <= 80; time += 2)
    for (const person of actors) {
      const p = positionOccupant(person, b, time, 12)

      if (!p.hidden && (p.detail ?? p.activity) === action) return true
    }

  return false
}

it.each([
  [
    '滨湖餐厅',
    [['convenience-store'], ['dining-banquettes'], ['study-counter']],
    3,
    'turningPages',
  ],
  [
    '莘莘美食城',
    [
      ['produce-displays', 'convenience-store'],
      ['tray-return', 'serving-counter'],
      ['market-booths', 'pickup-shelves'],
    ],
    1,
    'selectingProduce',
  ],
  [
    '大学城食堂',
    [['order-terminal'], ['meal-condiments'], ['family-round-tables']],
    2,
    'addingSeasoning',
  ],
  [
    '中心食堂',
    [
      ['meal-pickup', 'tray-return'],
      ['teaching-hob', 'demo-prep-table'],
    ],
    2,
    'demonstratingCooking',
  ],
  [
    '重庆邮电大学雨红莲',
    [
      ['event-signup', 'exhibit-cases'],
      ['poster-worktable', 'mounting-bench'],
    ],
    2,
    'mountingPrint',
  ],
  [
    '宜伦楼',
    [
      ['graph-board'],
      ['model-lab', 'graph-board'],
      ['faculty-consultation', 'faculty-files'],
    ],
    3,
    'reviewingSolution',
  ],
  [
    '新行政楼',
    [
      ['meeting-table'],
      ['records-shelves'],
      ['project-review-board'],
      ['it-service-bench', 'diagnostic-monitors'],
    ],
    4,
    'testingConnection',
  ],
])(
  '%s 的实际剖面按楼层保留用途，人物会用本层设备',
  (name, floors, level, action) => {
    const b = open(name)

    expect(b.section!.floors).toHaveLength(floors.length)
    for (const [i, parts] of floors.entries())
      for (const part of parts)
        expect(
          b.section!.floors[i].getObjectByName(part),
          name + ' ' + (i + 1) + ' ' + part,
        ).toBeDefined()

    expect(uses(b, level, action)).toBe(true)
  },
)

it.each([
  ['莘莘美食城', 1, 'selectingProduce', 'checkingProduce'],
  ['大学城食堂', 2, 'choosingCutlery', 'addingSeasoning'],
  ['中心食堂', 2, 'preparingIngredients', 'demonstratingCooking'],
])(
  '%s 的操作点由连续过道相连，行人避开楼梯和大门',
  (name, level, start, finish) => {
    const b = open(name)

    const staff = b.section!.visitors.find(
      (person) =>
        person.floor === level && person.play?.(0, 12).detail === start,
    )!

    expect(staff).toBeDefined()

    const poses = Array.from({ length: 70 }, (_, i) =>
      positionOccupant(staff, b, i * 0.25, 12),
    )

    expect(poses.at(-1)!.detail).toBe(finish)
    expect(
      Math.hypot(poses[0].x - poses.at(-1)!.x, poses[0].y - poses.at(-1)!.y),
    ).toBeGreaterThan(1.7)
    for (const [i, p] of poses.entries()) {
      expect(p.hidden).toBe(false)
      expect(contains([p.x, p.y], b.place.rings[0])).toBe(true)
      expect(besideStair(b.section!.stairs!, p.x, p.y)).toBe(false)
      expect(byDoor(b.visit!, p.x, p.y)).toBe(false)
      if (i)
        expect(
          Math.hypot(p.x - poses[i - 1].x, p.y - poses[i - 1].y),
        ).toBeLessThan(0.5)
    }
  },
)

it('大学城二层通往晶星超市的半层平台保留开口和护栏', () => {
  const { shop, floors } = open('大学城食堂').section!

  expect(shop!.level).toBe(2.5)
  expect(floors[1].getObjectByName('shop-platform')).toBeDefined()
  expect(floors[1].getObjectByName('convenience-store')).toBeDefined()
  expect(floors[2].getObjectByName('gallery-rail')).toBeDefined()
})

it('新行政楼四层有设备登记、检测工作区与普通办公室，检测工位集中设置', () => {
  const b = open('新行政楼')
  const floor = b.section!.floors[3]

  expect(floor.getObjectByName('device-intake-counter')).toBeDefined()
  expect(floor.getObjectByName('office-desks')).toBeDefined()

  const techs = b.section!.visitors.filter(
    (p) => p.floor === 4 && p.deskTask === 'testingConnection',
  )

  expect(techs.length).toBeGreaterThan(0)
  expect(techs.length).toBeLessThanOrEqual(3)
})
