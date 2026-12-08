// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import { Mesh, type Object3D, Raycaster, Vector3 } from 'three'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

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

const model = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const traffic = makeTraffic(model)

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

it('大学城食堂一层一号商铺分设点餐和取餐台，员工和顾客之间隔着柜台', () => {
  const place = model.buildings.find((p) => p.name === '大学城食堂')!
  const visit = traffic.find((a) => a.visit?.place === place)!.visit
  const b = makeBuilding(place, model.elevation, visit)

  openSection(b, true)
  assert(b.section)
  b.group.updateMatrixWorld(true)

  const { floors, foodCounter, shop, visitors } = b.section

  expect(foodCounter?.level).toBe(1)
  expect(shop!.level).toBe(2.5)

  const [back, right, , front] = foodCounter!.corners

  const at = (u: number, v: number) =>
    back.map((n, i) => n + u * (right[i] - n) + v * (front[i] - n))

  const worker = visitors.find(
    (p) =>
      p.counter &&
      p.floor === 1 &&
      contains([p.seat[0], p.seat[1]], foodCounter!.corners),
  )

  expect(worker).toBeDefined()

  const fittings: Object3D[] = []

  floors[0].getObjectByName('inside')!.traverse((o) => {
    if (o.userData.fill) fittings.push(o)
  })

  function above(u: number, v: number) {
    const [x, z] = at(u, v)

    const ray = new Raycaster(
      new Vector3(x, b.base + 1.5, z),
      new Vector3(0, -1, 0),
      0,
      1.42,
    )

    return ray.intersectObjects(fittings, false)
  }

  expect(above(0.24, 0.5).at(0)?.point.y).toBeGreaterThan(b.base + 1.07)
  expect(above(0.76, 0.5).at(0)?.point.y).toBeCloseTo(b.base + 0.94, 2)
  for (const u of [0.25, 0.5, 0.75]) {
    expect(above(u, 0.31)).toHaveLength(0)
    expect(above(u, 0.82)).toHaveLength(0)
  }

  expect(
    floors.map((f) => Boolean(f.getObjectByName('order-terminal'))),
  ).toEqual([true, false, false])

  function visibleAt(u: number, v: number, height: number) {
    const [x, z] = at(u, v)
    const eye = new Vector3(1, 1, 1).normalize()
    const from = new Vector3(x, b.base + height, z).addScaledVector(eye, 40)
    const ray = new Raycaster(from, eye.negate())

    return ray.intersectObjects(fittings, false)[0]?.object.parent!.name
  }

  expect(visibleAt(0.24, 0.5, 1.34)).toBe('order-terminal')
  expect(visibleAt(0.55, 0.1, 0.88)).toBe('serving-counter')
})

it.each([
  ['明理苑8舍', 1],
  ['莘莘美食城', 1],
  ['大学城食堂', 2.5],
  ['滨湖餐厅', 1],
])('%s 的商店位于第 %s 层，货架前的通道与楼面等高', (name, level) => {
  const place = model.buildings.find((p) => p.name === name)!
  const visit = traffic.find((a) => a.visit?.place === place)!.visit
  const building = makeBuilding(place, model.elevation, visit)

  openSection(building, true)
  assert(building.section)
  building.group.updateMatrixWorld(true)

  const { floors, stairs, storey, shop } = building.section
  const index = Math.floor(level) - 1

  expect(floors.map((f) => !!f.getObjectByName('convenience-store'))).toEqual(
    floors.map((_, i) => i === index),
  )
  expect(shop!.level).toBe(level)

  const [back, right, , front] = shop!.corners

  const at = (u: number, v: number) =>
    back.map((n, i) => n + u * (right[i] - n) + v * (front[i] - n))

  const deck = building.base + (level - 1) * storey
  const fixtures: Object3D[] = []

  for (const floor of floors) {
    for (const item of floor.children) {
      if (item.name === 'person') continue

      item.traverse((o) => {
        if (o.userData.fill) fixtures.push(o)
      })
    }
  }

  function surface([x, y]: number[]) {
    const ray = new Raycaster(
      new Vector3(x, deck + 2.2, y),
      new Vector3(0, -1, 0),
      0,
      2.3,
    )

    return ray.intersectObjects(fixtures, false)[0]?.point.y
  }

  for (const q of shop!.corners) expect(contains(q, place.rings[0])).toBe(true)

  for (const u of [0.44, 0.5, 0.56])
    for (const v of [0.34, 0.65, 0.94, 1, 1.07])
      expect(surface(at(u, v))).toBeCloseTo(deck, 3)

  if (name === '明理苑8舍') {
    const [x, y] = at(0.5, 1)

    expect(Math.hypot(x - visit!.door[0], y - visit!.door[1])).toBeLessThan(12)
    expect(floors[0].getObjectByName('bunks')).toBeDefined()
  }
  if (name === '莘莘美食城') {
    expect(place.levels).toBe(3)
    expect(place.use).toBe('canteen')
    expect(floors[0].getObjectByName('dining-tables')).toBeUndefined()
    expect(floors[2].getObjectByName('dining-tables')).toBeDefined()
  }
  if (name === '大学城食堂') {
    const landing = [stairs!.x + stairs!.length, stairs!.y + stairs!.width / 2]

    expect(at(0.5, 1)[0]).toBeCloseTo(landing[0])
    expect(at(0.5, 1)[1]).toBeCloseTo(landing[1])
    expect(floors[2].getObjectByName('gallery-rail')).toBeDefined()
    expect(floors.every((f) => f.getObjectByName('dining-tables'))).toBe(true)
  }
})

it('兴业苑食堂的首层显示商店营业，坐在门厅的访客等候，三楼仍显示用餐', async () => {
  const { venueActivity } =
    await import('@/components/cqupt-campus/data/venues')

  const { visitPose } =
    await import('@/components/cqupt-campus/sim/traffic/visits')

  const { selectionStatus } =
    await import('@/components/cqupt-campus/sim/simulation')

  const place = model.buildings.find((b) => b.name === '莘莘美食城')!
  const visit = traffic.find((a) => a.visit?.place === place)!.visit
  const action = venueActivity(place, 12, 12, 1).action

  expect(selectionStatus(place, action, 'zh')).toBe('营业中')
  expect(selectionStatus(place, action, 'en')).toBe('Open for shopping')
  expect(venueActivity(place, 12, 12, 3).action).toBe('lunch')
  expect(venueActivity(place, 12, 23, 1).action).toBe('closed')

  const visitor = visitPose(
    {
      ...visit!.path.at(visit!.path.length),
      speed: 0,
      distance: visit!.path.length,
      waiting: true,
    },
    visit!,
  )

  expect(visitor.seated).toBe(true)
  expect(
    selectionStatus({ id: 'guest', kind: 'student' }, visitor.activity, 'zh'),
  ).toBe('门厅等候')
})

it('莘莘超市货架、鲜果、冷链和收银沿真实一楼展开，保留大门和楼梯净空', async () => {
  const { besideStair } =
    await import('@/components/cqupt-campus/world/buildings/stairs')

  const { byDoor } =
    await import('@/components/cqupt-campus/world/buildings/visit-room')

  const place = model.buildings.find((p) => p.name === '莘莘美食城')!

  const guest = traffic
    .slice()
    .reverse()
    .find((a) => a.visit?.place === place)!.visit

  const building = makeBuilding(place, model.elevation, guest)

  openSection(building, true)
  assert(building.section)

  const [market, second, third] = building.section.floors
  const tiles = new Set()

  for (const [name, minExtent] of [
    ['grocery-aisles', 40],
    ['produce-islands', 12],
    ['dairy-refrigerators', 30],
    ['frozen-food-cases', 15],
    ['checkout-lanes', 12],
  ] as const) {
    const group = market.getObjectByName(name)!

    expect(group, name).toBeDefined()
    expect(second.getObjectByName(name)).toBeUndefined()
    expect(third.getObjectByName(name)).toBeUndefined()

    const xs: number[] = [],
      ys: number[] = []

    let hitsBoundary = false

    group.traverse((mesh) => {
      if (!mesh.userData.fill) return

      assert(mesh instanceof Mesh)

      const pos = mesh.geometry.attributes.position

      for (let i = 0; i < pos.count; i += 3) {
        const x = pos.getX(i),
          y = pos.getZ(i)

        xs.push(x)
        ys.push(y)
        tiles.add(Math.floor(x / 8) + ',' + Math.floor(y / 8))
        if (
          !contains([x, y], place.rings[0]) ||
          besideStair(building.section!.stairs!, x, y) ||
          byDoor(guest!, x, y)
        )
          hitsBoundary = true
      }
    })

    const extent = Math.hypot(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...ys) - Math.min(...ys),
    )

    expect(extent, name).toBeGreaterThan(minExtent)
    expect(hitsBoundary, name).toBe(false)
  }

  expect(tiles.size).toBeGreaterThan(34)
})

it('莘莘一楼营业时顾客和理货员在各自货架旁活动，打烊后离场', async () => {
  const { positionOccupant } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const place = model.buildings.find((p) => p.name === '莘莘美食城')!

  const guest = traffic
    .slice()
    .reverse()
    .find((a) => a.visit?.place === place)!.visit

  const b = makeBuilding(place, model.elevation, guest)

  openSection(b, true)
  assert(b.section)
  b.group.updateMatrixWorld(true)

  const front = b.section.shop!.corners[0]

  const people = b.section.visitors.filter(
    (p) =>
      p.floor === 1 &&
      p.play &&
      Math.hypot(p.seat[0] - front[0], p.seat[1] - front[1]) > 16,
  )

  expect(people.length).toBeGreaterThanOrEqual(6)
  expect(people.filter((p) => p.name?.includes('理货'))).toHaveLength(1)

  const inside = b.section.floors[0].getObjectByName('inside')!
  const fixtures: Object3D[] = []

  inside.traverse((mesh) => {
    if (mesh.userData.fill) fixtures.push(mesh)
  })

  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2.3)
  const beside = new Set()

  for (const person of people) {
    const p = positionOccupant(person, b, 0, 10)

    const reach = new Raycaster(
      new Vector3(p.x, b.base + 0.68, p.y),
      new Vector3(),
      0,
      1.75,
    )

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ] as const) {
      reach.ray.direction.set(dx, 0, dy)

      const hit = reach.intersectObjects(fixtures, false)[0]

      if (hit) beside.add(hit.object.parent!.name)
    }
  }

  expect([...beside]).toEqual(
    expect.arrayContaining([
      'grocery-aisles',
      'produce-islands',
      'frozen-food-cases',
      'dairy-refrigerators',
    ]),
  )

  const ranges = people.map<ReturnType<typeof positionOccupant>[]>(() => [])
  const actions = new Set()

  for (let t = 0; t < 40; t += 2) {
    const visible = people.map((person) => positionOccupant(person, b, t, 10))

    for (const [index, p] of visible.entries()) {
      expect(p.hidden).toBe(false)
      actions.add(p.detail)
      ranges[index].push(p)
      for (const [dx, dy] of [
        [0, 0],
        [0.3, 0],
        [-0.3, 0],
        [0, 0.3],
        [0, -0.3],
      ] as const) {
        ray.ray.origin.set(p.x + dx, b.base + 2.3, p.y + dy)
        expect(ray.intersectObjects(fixtures, false)).toHaveLength(0)
      }

      for (const other of visible.slice(index + 1))
        expect(Math.hypot(p.x - other.x, p.y - other.y)).toBeGreaterThan(1)
    }
  }

  expect([...actions]).toEqual(
    expect.arrayContaining(['choosingGroceries', 'restockingShelf']),
  )
  for (const [index, person] of people.entries()) {
    const [start, ...others] = ranges[index]

    expect(
      Math.max(...others.map((p) => Math.hypot(start.x - p.x, start.y - p.y))),
    ).toBeGreaterThan(1)
    expect(positionOccupant(person, b, 10, 22).hidden).toBe(true)
  }
})
