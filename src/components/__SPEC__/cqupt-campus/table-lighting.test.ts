// @vitest-environment jsdom
import type { Object3D } from 'three'
import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import { meshFixture, materialFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'
import { venueActivity } from '@/components/cqupt-campus/data/venues'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const { FILL } =
  await import('@/pages/post/components/factory-yard/vendor/yard/theme')

function cutaway(name: string, properties: Partial<CampusBuilding> = {}) {
  const { place, student } = visitFixture({ name, ...properties })
  const b = makeBuilding(place, () => 0, student?.visit)

  openSection(b, true)

  return b
}

function circuit(floor: Object3D, name: string) {
  const lights = requiredFixture(floor.getObjectByName(name))

  expect(lights).toBeDefined()

  const fixture = requiredFixture(lights.getObjectByName('fixtures'))

  const lens = meshFixture(
    fixture.children.find((o) => o.userData.fill === 'lamp'),
  )

  lens.geometry.computeBoundingBox()

  return {
    lens,
    pool: requiredFixture(lights.getObjectByName('lamp-light')),
  }
}

it('夜间阅览桌的灯照在桌面，闭馆熄灭，日间和暂停快进不残留光斑', () => {
  const b = cutaway('老图书馆')
  const { floors, lightTables } = b.section!
  const { lens, pool } = circuit(floors[0], 'reading-lights')
  const surface = meshFixture(pool.children[0]).geometry.attributes.position

  expect(surface.getY(0) - b.base).toBeCloseTo(0.765)
  expect(lens.geometry.boundingBox!.max.y - b.base).toBeLessThan(1.5)

  const at = (h: number, dusk: number) => {
    lightTables!(h, dusk)

    return venueActivity(b.place, 0, h).action
  }

  expect(at(21.9, 1)).toBe('closing')
  expect(lens.material).toBe(FILL.lamp)
  expect(pool.visible).toBe(true)
  expect(at(22, 1)).toBe('closed')
  expect(lens.material).toBe(FILL.glass)
  expect(pool.visible).toBe(false)
  at(11, 0)
  expect(pool.visible).toBe(false)
  at(21, 0.6)
  expect(pool.visible).toBe(true)
  expect(materialFixture(pool.children[0]).opacity).toBeGreaterThan(0)
})

it('食堂先照亮备餐台，开门再亮餐桌，收档后两处同步熄灯，超市层独立', () => {
  const b = cutaway('莘莘美食城', { groundFloorUse: 'shop' as const })
  const { floors, lightTables } = b.section!

  expect(floors[0].getObjectByName('dining-lights')).toBeUndefined()

  const meal = circuit(floors[1], 'dining-lights')
  const counter = circuit(floors[1], 'counter-lights')

  expect(meal.lens.geometry.boundingBox!.max.y - b.base).toBeLessThan(
    b.section!.storey,
  )
  expect(
    meshFixture(counter.pool.children[0]).geometry.attributes.position.getY(0) -
      b.base,
  ).toBeCloseTo(0.945)
  for (const [hour, servingLight, tableLight] of [
    [6.4, false, false],
    [6.7, true, false],
    [7, true, true],
    [20.9, true, true],
    [21, false, false],
    [44.9, true, true],
    [45, false, false],
  ] as const) {
    lightTables!(hour, 1)
    expect(counter.pool.visible).toBe(servingLight)
    expect(meal.pool.visible).toBe(tableLight)
    expect(meal.lens.material).toBe(tableLight ? FILL.lamp : FILL.glass)
  }
})

it('供餐台上的灯柱落在餐盘后方的台沿，取餐区保持畅通', () => {
  const b = cutaway('滨湖餐厅')
  const staff = b.section!.visitors.filter((p) => p.floor === 1 && p.counter)

  const fixtures = requiredFixture(
    b
      .section!.floors[0].getObjectByName('counter-lights')!
      .getObjectByName('fixtures'),
  )

  const panels = fixtures.children.filter((o) => o.userData.fill)
  let bases = 0

  for (const mesh of panels) {
    const pos = meshFixture(mesh).geometry.attributes.position

    for (let i = 0; i < pos.count; i++) {
      if (Math.abs(pos.getY(i) - b.base - 0.94) > 0.001) continue

      const x = pos.getX(i),
        y = pos.getZ(i)

      const closest = staff.reduce((best, p) =>
        Math.hypot(x - p.seat[0], y - p.seat[1]) <
        Math.hypot(x - best.seat[0], y - best.seat[1])
          ? p
          : best,
      )

      const [cx, cy, h] = closest.seat
      const ahead = (x - cx) * Math.cos(h) + (y - cy) * Math.sin(h)

      expect(ahead).toBeGreaterThan(1.23)
      expect(ahead).toBeLessThan(1.4)
      bases++
    }
  }

  expect(bases).toBeGreaterThan(0)
})

it('楼层复制出的桌面光斑透过鼠标射线，让点击命中桌面或其后的人物', () => {
  const b = cutaway('老图书馆')

  b.section!.lightTables!(20, 1)
  b.group.updateMatrixWorld(true)

  const pool = circuit(b.section!.floors[1], 'reading-lights').pool
  const patch = meshFixture(pool.children[0])

  const center = new Vector3().fromBufferAttribute(
    patch.geometry.attributes.position,
    0,
  )

  patch.localToWorld(center)
  center.x += 0.03
  center.y += 2

  const ray = new Raycaster(center, new Vector3(0, -1, 0))

  expect(ray.intersectObject(pool, true)).toHaveLength(0)
})
