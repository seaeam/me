// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import { Mesh } from 'three'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import {
  contains,
  segmentDistance,
} from '@/components/cqupt-campus/kernel/footprint'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const { besideStair } =
  await import('@/components/cqupt-campus/world/buildings/stairs')

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const place = campus.buildings.find((p) => p.name === '莘莘美食城')!

const visit = makeTraffic(campus)
  .slice()
  .reverse()
  .find((a) => a.visit?.place.id === place.id)?.visit

const food = makeBuilding(place, campus.elevation, visit)

openSection(food, true)
assert(food.section)

const [market, canteen, street] = food.section.floors

function points(name: string) {
  const p = street.getObjectByName(name)!

  expect(p, name).toBeDefined()

  const result = []

  for (const mesh of p.children.filter((m) => m.userData.fill)) {
    assert(mesh instanceof Mesh)

    const vertices = mesh.geometry.attributes.position

    for (let i = 0; i < vertices.count; i++)
      result.push([vertices.getX(i), vertices.getZ(i)])
  }

  expect(result.length).toBeGreaterThan(0)

  return result
}

function distanceToWall(p: number[]) {
  return Math.min(
    ...place.rings[0]
      .slice(1)
      .map((end, i) => segmentDistance(p[0], p[1], place.rings[0][i], end)),
  )
}

function extent(p: number[][]) {
  const [xs, ys] = [0, 1].map((axis) => p.map((q) => q[axis]))

  return Math.hypot(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  )
}

it('真实美食街端头的烘焙岛有玻璃展示、面包架与可营业的外带窗口', () => {
  const island = points('bakery-island')
  const breads = points('bread-display')

  expect(extent(island)).toBeGreaterThan(9)
  expect(extent(breads)).toBeGreaterThan(6)
  expect([...island, ...breads].every((p) => contains(p, place.rings[0]))).toBe(
    true,
  )
  expect(food.section!.visitors.some((p) => p.floor === 3 && p.takeaway)).toBe(
    true,
  )
  expect(market.getObjectByName('bakery-island')).toBeUndefined()
  expect(canteen.getObjectByName('bakery-island')).toBeUndefined()
})

it('美食街两侧有临窗吧座和桌间散座，摊前取餐路线、楼梯与中央主街保留净空', () => {
  const bar = points('window-dining-counter'),
    cafe = points('cafe-tables')

  expect(bar.every((p) => distanceToWall(p) < 4.1)).toBe(true)
  expect(extent(bar)).toBeGreaterThan(25)
  expect(extent(cafe)).toBeGreaterThan(12)

  const occupied = [...bar, ...cafe, ...points('bakery-island')]

  expect(
    occupied.every(([x, y]) => !besideStair(food.section!.stairs!, x, y)),
  ).toBe(true)

  const paving = street.getObjectByName('market-promenade')!
  const marking = paving.children.find((p) => p.userData.line)

  assert(marking instanceof Mesh)

  const lane = marking.geometry.attributes

  for (let i = 0; i < lane.instanceStart.count; i++) {
    const a = [lane.instanceStart.getX(i), lane.instanceStart.getZ(i)],
      b = [lane.instanceEnd.getX(i), lane.instanceEnd.getZ(i)]

    expect(occupied.every((p) => segmentDistance(p[0], p[1], a, b) > 0.7)).toBe(
      true,
    )
  }

  for (const guest of food.section!.visitors.filter(
    (v) => v.floor === 3 && v.trayModel,
  ))
    for (let t = 0; t < 64; t += 0.7) {
      const p = guest.play!(t, 12)

      expect(
        occupied.every((q) => Math.hypot(p.x - q[0], p.y - q[1]) > 0.8),
      ).toBe(true)
    }
})

it('三个临街档口分别陈列蒸笼、冷盘和饮品，菜单字牌面向点单的一侧', () => {
  for (const name of [
    'steamer-display',
    'cold-deli-case',
    'drinks-display',
    'market-menu-boards',
  ]) {
    const p = points(name)

    expect(p.every((q) => contains(q, place.rings[0]))).toBe(true)
    expect(canteen.getObjectByName(name)).toBeUndefined()
  }
})
