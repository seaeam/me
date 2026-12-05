// @vitest-environment jsdom
import { Box3, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'
import { positionOccupant } from '../indoor-occupants'
import { selectionStatus } from '../simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } = await import('../architecture')

function diningHall(properties) {
  const { place, student } = visitFixture({ name: '中心食堂', ...properties })
  const building = makeBuilding(place, () => 0, student?.visit)

  openSection(building, true)
  building.group.updateMatrixWorld(true)

  return building
}

it('窗口工作人员穿围裙并戴工作帽，同层用餐者沿用自己的衣着', () => {
  const b = diningHall()
  const crew = b.section.visitors.filter((p) => p.counter)
  const diner = b.section.visitors.find((p) => !p.counter)

  expect(diner.group.getObjectByName('apron')).toBeUndefined()
  for (const person of crew) {
    const apron = person.group.getObjectByName('apron')
    const cap = person.group.getObjectByName('kitchen-cap')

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

  const staff = b.section.visitors.filter((p) =>
    p.name?.startsWith('食堂工作人员'),
  )

  expect(staff.length).toBeGreaterThan(1)
  expect(staff.some((p) => p.floor === 1)).toBe(false)
  expect(new Set(staff.map((p) => p.name)).size).toBe(staff.length)
  for (const p of staff) {
    const counter = p.layer.getObjectByName('serving-counter')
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
  const { litWindows } = await import('../campus-lighting')
  const b = diningHall()
  const people = b.section.visitors.filter((p) => p.floor === 1)
  const staff = people.filter((p) => p.counter)
  const diner = people.find((p) => !p.counter)
  const at = (p, h) => positionOccupant(p, b, 12, h)

  expect(staff.length).toBeGreaterThan(1)
  expect(at(diner, 6.7).hidden).toBeTruthy()
  for (const [hour, activity, zh, en] of [
    [6.7, 'mealPrep', '备餐中', 'Preparing meals'],
    [7.5, 'servingMeal', '窗口供餐', 'Serving meals'],
    [12, 'servingMeal', '窗口供餐', 'Serving meals'],
    [18, 'servingMeal', '窗口供餐', 'Serving meals'],
    [20.9, 'cleaningCounter', '收拾供餐台', 'Cleaning the counter'],
  ]) {
    for (const worker of staff) {
      const p = at(worker, hour)

      expect(p.activity).toBe(activity)
      expect(worker.group.visible).toBe(true)
      expect(worker.group.position.y).toBeCloseTo(b.base)
      expect(selectionStatus({}, p.activity, 'zh')).toBe(zh)
      expect(selectionStatus({}, p.activity, 'en')).toBe(en)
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
