// @vitest-environment jsdom
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { Object3D } from 'three'
import { isSpringSquare } from '@/components/cqupt-campus/world/landmarks/spring-square-layout'
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { segmentDistance } from '@/components/cqupt-campus/kernel/footprint'
import { labels, placeName } from '@/components/cqupt-campus/data/landmarks'
import {
  makeTraffic,
  selectionStatus,
} from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const source = (name: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

const campus = makeCampus(
  source('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  source('atlas'),
)

const square = requiredFixture(
  campus.plazas.filter(isSpringSquare).find((p) => p.name === '春华秋实广场'),
)

it('春华秋实广场位于二教与老图书馆之间，点击铺地得到广场名称', () => {
  expect(square).toBeDefined()

  const hall = requiredFixture(
    campus.buildings.find((p) => p.name === '第二教学楼'),
  )

  const library = requiredFixture(
    campus.buildings.find((p) => p.name === '老图书馆'),
  )

  expect(square.box.minY).toBeGreaterThan(hall.box.maxY)
  expect(square.box.maxY).toBeLessThan(library.box.minY)
  expect(labels).toContain(square.name)
  expect(placeName(square, 'en')).toBe('Chunhua Qiushi Square')
  expect(selectionStatus(square, undefined, 'zh')).toBe('校园广场')
  expect(campus.courtyard!.id).toBe('digital-library-courtyard')
})

it('广场步行通道连到两侧道路，银杏树干和草坪避开通道', () => {
  const walk = requiredFixture(
    campus.roads.find((p) => p.id === 'chunhua-qiushi-walk'),
  )

  expect(walk?.use).toBe('footway')

  const distance = ([x, y]: Coordinate, points: Coordinate[]) =>
    Math.min(
      ...points
        .slice(1)
        .map((end, i: number) => segmentDistance(x, y, points[i], end)),
    )

  for (const end of [walk.points[0], walk.points.at(-1)]) {
    expect(
      campus.roads.some((p) => p !== walk && distance(end!, p.points) < 0.5),
    ).toBe(true)
  }

  expect(square.grove.length).toBeGreaterThan(5)
  for (const p of square.grove) {
    expect(contains(p, square.rings[0])).toBe(true)
    expect(distance(p, walk.points)).toBeGreaterThan(3.3)
  }

  for (const lawn of square.lawns) {
    for (const p of lawn) expect(contains(p, square.rings[0])).toBe(true)

    for (let i = 1; i < walk.points.length; i++) {
      const a = walk.points[i - 1],
        b = walk.points[i]

      for (let j = 0; j <= 5; j++)
        expect(
          contains(
            a.map((v, k) => v + ((b[k] - v) * j) / 5),
            lawn,
          ),
        ).toBe(false)
    }
  }
})

it('广场的矮台有连续三级踏面，落脚处与铺地等高', async () => {
  const { squareFurniture } =
    await import('@/components/cqupt-campus/world/landmarks/spring-square')

  const { Raycaster, Vector3 } = await import('three')

  expect(squareFurniture).toBeTypeOf('function')

  const group = squareFurniture(square, campus.elevation)

  group.updateMatrixWorld(true)

  const meshes: Object3D[] = []

  group.traverse((o) => {
    if (o.userData.fill) meshes.push(o)
  })

  const [x, y] = square.terraceCenter
  const base = campus.elevation(x, y)

  const surface = (dx: number) => {
    const ray = new Raycaster(
      new Vector3(x + dx, base + 2, y),
      new Vector3(0, -1, 0),
    )

    return (
      ray.intersectObjects(meshes, false)[0]?.point.y ??
      campus.elevation(x + dx, y)
    )
  }

  const tops = [6.5, 6.1, 5.7, 5.3].map(surface)

  for (let i = 1; i < tops.length; i++)
    expect(tops[i] - tops[i - 1]).toBeCloseTo(0.15, 2)

  expect(tops[3]).toBeCloseTo(surface(0), 2)
  expect(group.getObjectByName('ginkgo-grove')).toBeDefined()
})

it('铺地上的银杏有贴地的树池，草坪里的银杏直接生长在草地上', async () => {
  const { squareFurniture } =
    await import('@/components/cqupt-campus/world/landmarks/spring-square')

  const { Raycaster, Vector3 } = await import('three')
  const group = squareFurniture(square, campus.elevation)

  group.updateMatrixWorld(true)

  const soil: Object3D[] = []

  group.traverse((o) => {
    if (o.userData.fill === 'grass') soil.push(o)
  })

  const planted = (p: Coordinate) => square.lawns.some((l) => contains(p, l))

  for (const p of [
    square.grove.find((p) => !planted(p)),
    square.grove.find(planted),
  ]) {
    const [x, y] = requiredFixture(p)

    const ray = new Raycaster(
      new Vector3(x + 0.62, campus.elevation(x, y) + 0.6, y),
      new Vector3(0, -1, 0),
      0,
      1,
    )

    const surface = ray.intersectObjects(soil, false)[0]

    if (planted([x, y])) expect(surface).toBeUndefined()
    else expect(surface?.point.y).toBeCloseTo(campus.elevation(x + 0.62, y), 1)
  }
})

it('学生的步行线穿过广场，校车、汽车、配送车和自行车留在外围道路', () => {
  const routes = makeTraffic(campus)
  const crossing = new Set()

  for (const actor of routes) {
    if (!actor.path) continue

    for (let d = 0; d < actor.path.length; d += 1.5) {
      const { x, y } = actor.path.at(d)

      if (!contains([x, y], square.rings[0])) continue

      crossing.add(actor.kind)
      expect(square.lawns.some((lawn) => contains([x, y], lawn))).toBe(false)
      expect(square.grove.every(([u, v]) => Math.hypot(x - u, y - v) > 1)).toBe(
        true,
      )
    }
  }

  expect([...crossing]).toEqual(['student'])
})

it('学生在广场错身时会避开绿地、树池和高台，保留铺地通行空间', () => {
  const walker = requiredFixture(
    makeTraffic(campus).find((actor) => actor.kind === 'student'),
  )

  const [x, y] = square.terraceCenter

  const [u, v] = requiredFixture(
    square.grove.find((p) => square.lawns.every((lawn) => !contains(p, lawn))),
  )

  const lawn = square.lawns[0]

  const middle = [0, 1].map(
    (k) => lawn.reduce((n, p) => n + p[k], 0) / lawn.length,
  )

  expect(walker.clearSidewalk!(middle[0], middle[1])).toBe(false)
  expect(walker.clearSidewalk!(u + 0.65, v)).toBe(false)
  expect(walker.clearSidewalk!(x, y)).toBe(false)
  expect(walker.clearSidewalk!(x + 8, y)).toBe(true)
})

it('广场树荫座椅和分类桶靠两侧绿地，横穿广场的步道留空', async () => {
  const { squareFurniture } =
    await import('@/components/cqupt-campus/world/landmarks/spring-square')

  const { Box3, Vector3 } = await import('three')
  const group = squareFurniture(square, campus.elevation)

  const walk = requiredFixture(
    campus.roads.find((r) => r.id === 'chunhua-qiushi-walk'),
  )

  const seats = requiredFixture(group.getObjectByName('grove-seating'))

  expect(seats?.children.length).toBeGreaterThanOrEqual(2)
  expect(group.getObjectByName('plaza-recycling')).toBeDefined()
  for (const s of seats.children) {
    const mid = new Box3().setFromObject(s).getCenter(new Vector3())

    expect(square.lawns.some((r) => contains([mid.x, mid.z], r))).toBe(true)
    expect(
      Math.min(
        ...walk.points
          .slice(1)
          .map((q, i) => segmentDistance(mid.x, mid.z, q, walk.points[i])),
      ),
    ).toBeGreaterThan(2)
  }
})

it('石铺广场的铺缝跨过整片空地，顺着地形收在绿地和树池边缘', async () => {
  const { squareFurniture } =
    await import('@/components/cqupt-campus/world/landmarks/spring-square')

  const { Box3, Vector3 } = await import('three')
  const group = squareFurniture(square, campus.elevation)
  const joints = requiredFixture(group.getObjectByName('plaza-paving-joints'))

  expect(joints).toBeDefined()

  const box = new Box3().setFromObject(joints)

  expect(box.max.x - box.min.x).toBeGreaterThan(75)
  expect(box.max.z - box.min.z).toBeGreaterThan(37)

  const lines = requiredFixture(
    joints.children.find((o) => o.userData.line === 'detail'),
  )

  const { instanceStart, instanceEnd } = meshFixture(lines).geometry.attributes

  const p = new Vector3(),
    q = new Vector3()

  for (let i = 0; i < instanceStart.count; i++) {
    p.fromBufferAttribute(instanceStart, i)
    q.fromBufferAttribute(instanceEnd, i)

    const x = (p.x + q.x) / 2,
      y = (p.z + q.z) / 2

    expect(contains([x, y], square.rings[0])).toBe(true)
    expect(square.lawns.some((r) => contains([x, y], r))).toBe(false)
    expect(Math.abs(campus.elevation(x, y) - (p.y + q.y) / 2)).toBeLessThan(
      0.12,
    )
  }
})

it('广场矮台后部有立体主景，前缘三级踏步和两侧入口留空', async () => {
  const { squareFurniture } =
    await import('@/components/cqupt-campus/world/landmarks/spring-square')

  const { Box3 } = await import('three')
  const group = squareFurniture(square, campus.elevation)
  const sculpture = requiredFixture(group.getObjectByName('ginkgo-sculpture'))

  expect(sculpture).toBeDefined()

  const box = new Box3().setFromObject(sculpture)
  const [x, y] = square.terraceCenter

  expect(box.max.y - box.min.y).toBeGreaterThan(4)
  expect(box.max.x - box.min.x).toBeGreaterThan(3)
  expect(box.max.x).toBeLessThan(x + 1)
  expect(box.min.x).toBeGreaterThan(x - 9.5)
  expect(box.min.z).toBeGreaterThan(y - 4.4)
  expect(box.max.z).toBeLessThan(y + 4.4)
})

it('矮台两侧的看台式坐凳能点到，学生会绕开坐凳，台前通路可行', async () => {
  const { squareFurniture } =
    await import('@/components/cqupt-campus/world/landmarks/spring-square')

  const { Box3, Vector3 } = await import('three')
  const group = squareFurniture(square, campus.elevation)
  const seats = requiredFixture(group.getObjectByName('terrace-seating'))

  expect(seats?.children.length).toBe(2)

  const walker = requiredFixture(
    makeTraffic(campus).find((a) => a.kind === 'student'),
  )

  for (const wing of seats.children) {
    const box = new Box3().setFromObject(wing)
    const mid = box.getCenter(new Vector3())

    expect(box.max.x - box.min.x).toBeGreaterThan(7)
    expect(walker.clearSidewalk!(mid.x, mid.z)).toBe(false)
  }

  expect(
    walker.clearSidewalk!(
      square.terraceCenter[0] + 10,
      square.terraceCenter[1],
    ),
  ).toBe(true)
})
