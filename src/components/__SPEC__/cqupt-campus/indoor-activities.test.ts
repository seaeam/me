// @vitest-environment jsdom
import type { SceneRoute } from '@/components/cqupt-campus/renderer/scene-types'
import assert from 'node:assert/strict'
import type { Object3D } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { selectionStatus } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

function cutaway(name: string) {
  const { place } = visitFixture({
    name,
    ...(name === '学院办公室' && { use: 'college_office' }),
  })

  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  return b
}

it.each([
  [
    '老图书馆',
    ['periodical-rack', 'catalogue-terminals', 'book-trolley', 'study-carrels'],
  ],
  ['中心食堂', ['meal-trays', 'tray-return']],
  ['信息实验楼', ['bench-instruments', 'test-boards']],
  ['学院办公室', ['printer', 'file-trays']],
  ['校医院', ['clinical-trolley', 'privacy-screen']],
  ['重邮宾馆', ['bedside-lamps', 'guest-supplies']],
  ['学生宿舍', ['study-materials']],
  ['第二教学楼', ['course-notes']],
])('%s 的示意楼层配备与用途对应的设备', (name, parts) => {
  const b = cutaway(name)

  for (const part of parts)
    expect(b.section!.floors[0].getObjectByName(part), part).toBeDefined()
})

it('同层读者能读书、检索、到架前选书，并沿原路回到自己的座位', () => {
  const b = cutaway('老图书馆')
  const readers = b.section!.visitors.filter((p) => p.floor === 1)
  const labels = new Set()
  let roundTrip = false

  for (const person of readers) {
    let atShelf = false
    let previous

    for (let i = 0; i < 320; i++) {
      const p = positionOccupant(person, b, i / 10, 10)

      if (p.hidden) continue

      labels.add(
        selectionStatus(
          { id: 'guest', kind: 'student', mobile: true },
          p.activity,
          'zh',
          p,
        ),
      )
      if (p.detail === 'browsingShelves') {
        atShelf = true
        expect(person.group.position.y).toBeCloseTo(b.base)
      }
      if (atShelf && p.detail === 'turningPages') {
        expect(
          Math.hypot(p.x - person.seat[0], p.y - person.seat[1]),
        ).toBeLessThan(0.01)
        roundTrip = true
      }
      if (previous)
        expect(Math.hypot(p.x - previous.x, p.y - previous.y)).toBeLessThan(
          0.18,
        )

      previous = p
    }
  }

  expect([...labels]).toEqual(
    expect.arrayContaining(['翻阅图书', '检索馆藏', '在书架前选书']),
  )
  expect(roundTrip).toBe(true)
})

it.each(['老图书馆', '中心食堂', '学院办公室', '信息实验楼', '校医院'])(
  '%s 的室内任务沿净空路线行走，站定才操作物件',
  async (name) => {
    const { Raycaster, Vector3 } = await import('three')
    const b = cutaway(name)
    const checked = new Set()
    const meshes: Object3D[] = []
    const floor = b.section!.floors[0].getObjectByName('inside')!

    floor.updateWorldMatrix(true, true)
    floor.traverse((o) => {
      if (o.userData.fill) meshes.push(o)
    })

    const ray = new Raycaster(undefined, new Vector3(0, -1, 0), 0, 1.23)

    for (const person of b.section!.visitors.filter(
      (p) => p.floor === 1 && p.excursion,
    )) {
      const period = name === '中心食堂' ? 24 : 32
      const work = positionOccupant(person, b, 0.49 * period, 12)

      if (checked.has(work.detail)) continue

      checked.add(work.detail)
      expect(work.speed).toBe(0)
      expect((work.route as SceneRoute).heightAt!(work.distance!)).toBe(0)
      for (let s = 0.28; s < work.route!.length; s += 0.075) {
        const { x, y } = work.route!.at(s)

        for (const [dx, dy] of [
          [0.18, 0],
          [-0.18, 0],
          [0, 0.18],
          [0, -0.18],
        ]) {
          ray.ray.origin.set(x + dx, b.base + 1.77, y + dy)
          expect(
            ray.intersectObjects(meshes, false)[0]?.object.parent!.name,
            work.detail,
          ).toBeUndefined()
        }
      }
    }

    expect(checked.size).toBeGreaterThan(0)
  },
)

it('用餐者的筷子随手臂举起，行走时放下，暂停时位置可复现', () => {
  const b = cutaway('中心食堂')

  const diner = b.section!.visitors.find(
    (p) => p.floor === 1 && p.deskTask === 'eatingMeal' && !p.excursion,
  )!

  const handAt = (t: number) => {
    positionOccupant(diner, b, t, 12)
    diner.group.updateWorldMatrix(true, true)

    return diner.group.getObjectByName('chopsticks')
  }

  const tool = handAt(8)

  expect(tool).toBeDefined()

  const first = tool!.matrixWorld.clone()

  expect(handAt(9)!.matrixWorld.equals(first)).toBe(false)
  expect(handAt(8)!.matrixWorld.equals(first)).toBe(true)
  handAt(0)

  const visible: Object3D[] = []

  diner.group.traverseVisible((o) => visible.push(o))
  expect(visible).not.toContain(tool)
})

it('图书馆设有独立书库通道，读者站着查阅参考书并走到书架前查找', () => {
  const b = cutaway('老图书馆')
  const reader = b.section!.visitors.find((p) => p.floor === 1 && p.standing)!

  expect(reader).toBeDefined()
  expect(b.section!.floors[0].getObjectByName('atlas-stand')).toBeDefined()

  const actions = new Set()

  for (let i = 0; i < 300; i++) {
    const p = positionOccupant(reader, b, i / 10, 10)

    expect(reader.group.position.y).toBeCloseTo(b.base)
    actions.add(p.detail)
  }

  expect([...actions]).toEqual(
    expect.arrayContaining([
      'consultingAtlas',
      'browsingShelves',
      'walkingToStation',
    ]),
  )
  expect(positionOccupant(reader, b, 12, 23).hidden).toBe(true)
})

it('超市里的顾客沿货架前的过道选货再到收银台结账', () => {
  const { place } = visitFixture({ name: '莘莘美食城', groundFloorUse: 'shop' })
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const shopper = b.section.visitors.find((p) => p.floor === 1 && p.standing)!

  expect(shopper).toBeDefined()

  const seen = new Set()

  for (let t = 0; t < 32; t += 0.2)
    seen.add(positionOccupant(shopper, b, t, 12).detail)

  expect([...seen]).toEqual(
    expect.arrayContaining(['choosingGroceries', 'checkingOut']),
  )
})

it('归还的餐盘从桌面随人端到回收台，返回座位时盘子留在台上', () => {
  const b = cutaway('中心食堂')
  const p = b.section!.visitors.find((p) => p.floor === 1 && p.excursion)!
  const tray = p.layer.getObjectByName('returning-tray')!

  expect(tray).toBeDefined()

  const centres = []

  for (const t of [4.9, 8, 12, 17.9]) {
    positionOccupant(p, b, t, 12)
    centres.push(tray.position.clone())
  }

  expect(centres[0].y - b.base).toBeCloseTo(0.76)
  expect(centres[1].distanceTo(centres[0])).toBeGreaterThan(0.4)
  expect(centres[2].y - b.base).toBeCloseTo(0.925)
  expect(centres[2].distanceTo(centres[3])).toBeCloseTo(0)
})

it('公共门厅除长凳外也有公告与传单，访客走到架前再查看', () => {
  const b = cutaway('校园服务中心')

  expect(b.section!.floors[0].getObjectByName('notice-board')).toBeDefined()
  expect(b.section!.floors[0].getObjectByName('leaflet-rack')).toBeDefined()

  const reader = b.section!.visitors.find((p) => p.floor === 1 && p.excursion)!

  expect(positionOccupant(reader, b, 15, 10).detail).toBe('readingNotices')
})

it('体育馆使用独立的训练垫，热身者从长凳走到垫上伸展', () => {
  const b = cutaway('大学体育馆')
  const athlete = b.section!.visitors.find((p) => p.floor === 1 && p.excursion)!

  expect(athlete).toBeDefined()
  expect(b.section!.floors[0].getObjectByName('warmup-mat')).toBeDefined()

  const pose = positionOccupant(athlete, b, 15, 10)

  expect(pose.detail).toBe('stretching')
  expect(pose.speed).toBe(0)
})

it('宿舍仍开放时，楼下商店过了营业时段便不再出现购物者', () => {
  const b = cutaway('明理苑8舍')
  const shopper = b.section!.visitors.find((p) => p.name === '超市顾客')!

  expect(positionOccupant(shopper, b, 8, 19).hidden).toBe(false)
  expect(positionOccupant(shopper, b, 8, 22.75).hidden).toBe(true)
})

it('读者在翻页之间会停下来细读，跨日改变阅读节奏，回到同一天可复现', () => {
  const b = cutaway('老图书馆')

  const reader = b.section!.visitors.find(
    (p) => !p.excursion && p.deskTask === 'turningPages',
  )!

  const sample = (d: number) =>
    Array.from(
      { length: 96 },
      (_, i) => positionOccupant(reader, b, i / 2, 10 + 24 * d).detail,
    )

  const first = sample(0)

  expect(first).toContain('readingPassage')
  expect(first).toContain('turningPages')
  expect(sample(7)).not.toEqual(first)
  expect(sample(0)).toEqual(first)
})
