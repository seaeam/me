// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import { Mesh, Box3, Raycaster, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const { besideStair } =
  await import('@/components/cqupt-campus/world/buildings/stairs')

const { byDoor } =
  await import('@/components/cqupt-campus/world/buildings/visit-room')

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const visits = new Map(
  makeTraffic(campus)
    .filter((a) => a.visit)
    .map((a) => [a.visit!.place, a.visit]),
)

const programmes = [
  ['第九教学楼', 'advising lectern coaching drafting carrels reserves'],
  ['长波楼', 'calibration instruments research'],
  ['第二教学楼', 'reserves carrels coaching'],
  ['第三教学楼', 'repair peripherals routing capture review'],
  ['第四教学楼', 'capture coaching circuits critique'],
  ['第五教学楼', 'coaching drafting gallery conference critique'],
  ['经济管理学院', 'advising archive analysis negotiation conference reserves'],
  ['通信学院和逸夫楼', 'control conference fibre instruments'],
  ['滨湖餐厅', 'coffee lounge reading'],
  ['大学城食堂', 'takeaway noodle sharing'],
  ['中心食堂', 'clearing demonstration'],
]

it.each(programmes)(
  '%s 按楼层布置专用区，家具留在楼内并给楼梯和入口让路',
  (name, expected) => {
    const place = campus.buildings.find((p) => p.name === name)!
    const building = makeBuilding(place, campus.elevation, visits.get(place))

    openSection(building, true)
    assert(building.section)
    building.group.updateMatrixWorld(true)

    const levels = expected.split(' ')

    expect(building.section.floors).toHaveLength(levels.length)

    for (const [i, use] of levels.entries()) {
      const feature = building.section.floors[i].getObjectByName(
        'programme-' + use,
      )!

      expect(feature, name + ' ' + (i + 1) + 'F ' + use).toBeDefined()

      const p = new Vector3(),
        points: [number, number][] = []

      feature.traverse((m) => {
        if (!(m instanceof Mesh) || !m.userData.fill) return

        const vertices = m.geometry.attributes.position

        for (let v = 0; v < vertices.count; v++) {
          p.fromBufferAttribute(vertices, v).applyMatrix4(m.matrixWorld)

          const at: [number, number] = [p.x, p.z]

          if (
            !contains(at, place.rings[0]) ||
            place.rings.slice(1).some((h) => contains(at, h)) ||
            besideStair(building.section!.stairs!, ...at) ||
            (i === 0 && byDoor(building.entrance!, ...at))
          )
            throw Error(name + ' ' + use + ' ' + at)

          points.push(at)
        }
      })

      const [a, b, , d] = building.section.programmeRooms[i + 1].corners
      const width = Math.hypot(b[0] - a[0], b[1] - a[1])
      const down = new Raycaster()

      down.far = 3.1

      const geometry = feature.children.filter(
        (c) => c instanceof Mesh && Boolean(c.userData.fill),
      )

      for (let v = 0.15; v < 0.98; v += 0.07)
        for (const offset of [-0.45, 0, 0.45]) {
          const u = 0.5 + offset / width

          down.set(
            new Vector3(
              a[0] + u * (b[0] - a[0]) + v * (d[0] - a[0]),
              building.base + i * building.section.storey + 3.05,
              a[1] + u * (b[1] - a[1]) + v * (d[1] - a[1]),
            ),
            new Vector3(0, -1, 0),
          )
          expect(
            down.intersectObjects(geometry, false),
            name + ' ' + use + ' 工作区中央通道',
          ).toHaveLength(0)
        }

      const first = points[0]

      expect(
        Math.max(
          ...points.map((p) => Math.hypot(p[0] - first[0], p[1] - first[1])),
        ),
      ).toBeGreaterThan(3.5)
    }
  },
)

it('晶星半层平台另有打包台与套叠购物篮，原有楼梯来路留空', () => {
  const place = campus.buildings.find((p) => p.name === '大学城食堂')!
  const building = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(building, true)
  assert(building.section)

  const layer = building.section.floors[1]

  expect(layer.getObjectByName('mezzanine-packing-counter')).toBeDefined()
  expect(building.section.shop!.level).toBe(2.5)
})

it.each([
  ['长波楼', 1, 'instrument-bay-partitions'],
  ['滨湖餐厅', 1, 'cafe-backbar'],
  ['经济管理学院', 4, 'negotiation-observers'],
])('%s 的第 %i 层工作区有配套的 %s', (name, level, fitting) => {
  const place = campus.buildings.find((p) => p.name === name)!
  const b = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(b, true)
  assert(b.section)

  const part = b.section.floors[level - 1].getObjectByName(fitting)!

  expect(part).toBeDefined()
  expect(
    part.children.some((c) => c instanceof Mesh && Boolean(c.userData.fill)),
  ).toBe(true)
})

it.each([
  ['第九教学楼', 5],
  ['长波楼', 1],
  ['第四教学楼', 3],
])('%s 第%i层使用专用区的学生坐在区内工位', (name, level) => {
  const place = campus.buildings.find((p) => p.name === name)!
  const b = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(b, true)
  assert(b.section)

  const corners = b.section.programmeRooms[level].corners
  const ring = [...corners, corners[0]]

  const sampled = b.section.visitors.filter(
    (p) =>
      p.floor === level && p.deskTask && contains([p.seat[0], p.seat[1]], ring),
  )

  expect(sampled.length).toBeGreaterThan(0)
})

it('滨湖二层是成片餐饮卡座与沙发岛，三层分成纵向长桌和独立静阅区，每层设施横跨楼翼', () => {
  const place = campus.buildings.find((p) => p.name === '滨湖餐厅')!
  const b = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(b, true)
  assert(b.section)
  b.group.updateMatrixWorld(true)
  for (const [floor, models] of [
    [2, ['lakeside-window-booths', 'lakeside-sofa-islands']],
    [3, ['lakeside-communal-desks', 'lakeside-reading-carrels']],
  ] as const) {
    for (const model of models) {
      const piece = b.section.floors[floor - 1].getObjectByName(model)!

      expect(piece, model).toBeDefined()

      const box = new Box3().setFromObject(piece)

      expect(
        Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z),
        model + ' 的楼翼分布',
      ).toBeGreaterThan(19)
    }

    const served = b.section.visitors.filter(
      (v) => v.floor === floor && v.counter,
    )

    expect(served.length).toBeGreaterThan(0)
  }

  const outlets = (level: number) =>
    b.section!.visitors.filter((v) => v.floor === level && v.counter).length

  expect(outlets(3)).toBeLessThan(outlets(2))
  expect(
    b.section.floors[2].getObjectByName('lakeside-refectory-tables'),
  ).toBeDefined()
  expect(
    b.section.visitors.some(
      (p) => p.floor === 3 && p.deskTask === 'eatingMeal',
    ),
  ).toBe(true)
})

it.each([
  ['第九教学楼', 5, 'reserves'],
  ['第三教学楼', 3, 'peripherals'],
  ['第五教学楼', 3, 'drafting'],
])('%s 第 %i 层的次楼翼也设相关专用区', (name, level, other) => {
  const place = campus.buildings.find((p) => p.name === name)!
  const b = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(b, true)
  assert(b.section)
  b.group.updateMatrixWorld(true)

  const part = b.section.floors[level - 1].getObjectByName(
    'programme-' + other,
  )!

  expect(part).toBeDefined()

  const bounds = new Box3().setFromObject(part),
    centre = bounds.getCenter(new Vector3())

  const main = b.section.programmeRooms[level].corners

  const mx = (main[0][0] + main[2][0]) / 2,
    my = (main[0][1] + main[2][1]) / 2

  expect(Math.hypot(centre.x - mx, centre.z - my)).toBeGreaterThan(12)
})

it.each([
  ['大学城食堂', 2, 'noodle-hall-tables', 42],
  ['大学城食堂', 3, 'round-supper-sets', 42],
  ['中心食堂', 2, 'tasting-tables', 21],
])('%s 第%i层的大桌类型沿整个用餐区布置', (name, level, model, spread) => {
  const place = campus.buildings.find((p) => p.name === name)!
  const b = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(b, true)
  assert(b.section)
  b.group.updateMatrixWorld(true)

  const part = b.section.floors[level - 1].getObjectByName(model)!

  expect(part).toBeDefined()

  const box = new Box3().setFromObject(part)

  expect(
    Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z),
  ).toBeGreaterThan(spread)
})
