// @vitest-environment jsdom
import { type Object3D, Box3, Raycaster, Vector3 } from 'three'
import assert from 'node:assert/strict'
import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import type { SectionOccupant } from '@/components/cqupt-campus/world/buildings/section-occupant'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { selectionStatus } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

function diningHall(properties: Partial<CampusBuilding> = {}) {
  const { place, visitor: student } = visitFixture({
    name: '中心食堂',
    ...properties,
  })

  const building = makeBuilding(place, () => 0, student?.visit)

  openSection(building, true)
  assert(building.section)
  building.group.updateMatrixWorld(true)

  return building
}

it('窗口工作人员穿围裙并戴工作帽，同层用餐者沿用自己的衣着', () => {
  const b = diningHall()
  const crew = b.section!.visitors.filter((p) => p.counter)
  const diner = b.section!.visitors.find((p) => !p.counter)!

  expect(diner.group.getObjectByName('apron')).toBeUndefined()
  for (const person of crew) {
    const apron = person.group.getObjectByName('apron')!
    const cap = person.group.getObjectByName('kitchen-cap')!

    expect(apron).toBeDefined()
    expect(cap).toBeDefined()

    const bottom = b.base + person.layer.position.y
    const cloth = new Box3().setFromObject(apron)
    const hat = new Box3().setFromObject(cap)

    expect(cloth.min.y - bottom).toBeLessThan(0.85)
    expect(cloth.max.y - bottom).toBeGreaterThan(1.25)
    expect(hat.min.y - bottom).toBeGreaterThan(1.58)
  }
})

it('供餐员站在柜台内侧，按楼层和窗口点选，超市楼层不生成供餐员', () => {
  const b = diningHall({ name: '莘莘美食城', groundFloorUse: 'shop' })

  const staff = b.section!.visitors.filter((p) =>
    p.name?.startsWith('食堂工作人员'),
  )

  expect(staff.length).toBeGreaterThan(1)
  expect(staff.some((p) => p.floor === 1)).toBe(false)
  expect(new Set(staff.map((p) => p.name)).size).toBe(staff.length)
  for (const p of staff) {
    const counter = p.layer.getObjectByName('serving-counter')!
    const [x, y, h] = p.seat

    const ray = new Raycaster(
      new Vector3(x, b.base + p.layer.position.y + 0.65, y),
      new Vector3(Math.cos(h), 0, Math.sin(h)),
      0,
      1.25,
    )

    const hit = ray.intersectObject(counter, true).at(0)

    expect(hit?.distance).toBeGreaterThan(0.4)
    expect(p.english).toMatch(/^Dining hall staff /)
  }
})

it('清晨先备餐再迎客，两餐之间保留供餐窗口，收档后人员与灯光一同退场', async () => {
  const { litWindows } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const b = diningHall()
  const people = b.section!.visitors.filter((p) => p.floor === 1)
  const staff = people.filter((p) => p.counter)
  const diner = people.find((p) => !p.counter)!
  const at = (p: SectionOccupant, h: number) => positionOccupant(p, b, 12, h)

  expect(staff.length).toBeGreaterThan(1)
  expect(at(diner, 6.7).hidden).toBeTruthy()
  for (const [hour, activity, zh, en] of [
    [6.7, 'mealPrep', '备餐中', 'Preparing meals'],
    [7.5, 'servingMeal', '窗口供餐', 'Serving meals'],
    [12, 'servingMeal', '窗口供餐', 'Serving meals'],
    [18, 'servingMeal', '窗口供餐', 'Serving meals'],
    [20.9, 'cleaningCounter', '收拾供餐台', 'Cleaning the counter'],
  ] as const) {
    for (const worker of staff) {
      const p = at(worker, hour)

      expect(p.activity).toBe(activity)
      expect(worker.group.visible).toBe(true)
      expect(worker.group.position.y).toBeCloseTo(b.base)
      expect(
        selectionStatus({ id: 'guest', kind: 'student' }, p.activity, 'zh'),
      ).toBe(zh)
      expect(
        selectionStatus({ id: 'guest', kind: 'student' }, p.activity, 'en'),
      ).toBe(en)
    }

    expect(litWindows(b.place, hour, 0, 60)).toBeGreaterThan(0)
  }

  expect(staff.map((p) => at(p, 15).activity)).toContain('servingMeal')
  expect(staff.map((p) => at(p, 15).activity)).toContain('mealPrep')
  for (const hour of [21, 23, 2, 6.4]) {
    expect(staff.every((p) => at(p, hour).hidden)).toBe(true)
    expect(litWindows(b.place, hour, 0, 60)).toBe(0)
  }
})

it('供餐员从菜盆舀菜，收档时换抹布贴着柜面擦拭', () => {
  const b = diningHall()
  const staff = b.section!.visitors.find((p) => p.counter && p.floor === 1)!

  const visibleTool = (name: string) => {
    let tool: Object3D | undefined

    staff.group.traverseVisible((o) => {
      if (o.name === name) tool = o
    })

    return tool
  }

  const heights = []

  for (let t = 0; t < 5; t += 0.2) {
    const pose = positionOccupant(staff, b, t, 12)

    expect(
      selectionStatus(
        { id: 'guest', kind: 'student' },
        pose.activity,
        'zh',
        pose,
      ),
    ).toBe('用餐勺分菜')

    const tip = visibleTool('serving-ladle')!.localToWorld(
      new Vector3(0.27, -0.03, 0),
    )

    heights.push(tip.y - b.base)
  }

  expect(Math.min(...heights)).toBeCloseTo(1.02, 1)
  expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.14)

  const beforeCleanup = positionOccupant(staff, b, 2, 20.75)
  const wiping = positionOccupant(staff, b, 2, 20.9)

  expect(
    Math.hypot(wiping.x - beforeCleanup.x, wiping.y - beforeCleanup.y),
  ).toBeGreaterThan(0.15)
  expect(visibleTool('serving-ladle')).toBeUndefined()

  const cloth = visibleTool('counter-cloth')!

  cloth.updateWorldMatrix(true, true)
  expect(new Box3().setFromObject(cloth).min.y - b.base).toBeCloseTo(0.94, 2)

  const before = cloth.getWorldPosition(new Vector3())

  positionOccupant(staff, b, 3, 20.9)
  expect(
    cloth.getWorldPosition(new Vector3()).distanceTo(before),
  ).toBeGreaterThan(0.04)
})
