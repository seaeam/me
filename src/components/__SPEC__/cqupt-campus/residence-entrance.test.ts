// @vitest-environment jsdom
import type { Object3D } from 'three'
import { meshFixture } from './mesh-fixture'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { FILL } from '@/pages/post/components/factory-yard/vendor/yard/theme'
import { visitFixture } from './visit-fixture'

const signs: string[] = []

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: s.length * 64 }),
      clearRect() {},
      fillText(text) {
        signs.push(text)
      },
    }),
  }),
})

it.each([
  ['宁静苑2舍', true],
  ['宁静苑3舍', false],
])(
  '%s 的入口雨棚挑出外墙，格窗按迎新照片分布，台阶到门厅的通道连通',
  async (name, leftWindow) => {
    const { makeBuilding } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const { place, visitor: student } = visitFixture({
      name,
      formerNumber: leftWindow ? 9 : 10,
      entrancePhoto: leftWindow ? 'nj1.jpg' : 'nj4.jpg',
      use: 'dormitory',
      levels: 6,
      height: 19.8,
    })

    const { visit } = student
    const building = makeBuilding(place, () => 0, visit)
    const [nx, nz] = visit.n

    const xyz = (side: number, outside: number, z: number) =>
      new Vector3(
        visit.door[0] - nx * outside - nz * side,
        building.base + z,
        visit.door[1] - nz * outside + nx * side,
      )

    building.group.updateMatrixWorld(true)

    const meshes: Object3D[] = []

    building.shell.traverse((o) => {
      if (
        'isMesh' in o &&
        o.isMesh &&
        !('isLineSegments2' in o && o.isLineSegments2) &&
        !(
          'map' in meshFixture(o).material &&
          Reflect.get(meshFixture(o).material, 'map')
        )
      )
        meshes.push(o)
    })

    const ray = (origin: Vector3, direction: Vector3, far: number) =>
      new Raycaster(origin, direction, 0.01, far).intersectObjects(
        meshes,
        false,
      )

    const up = new Vector3(0, 1, 0),
      inward = new Vector3(nx, 0, nz)

    const roof = ray(xyz(0, 0.68, 0.2), up, 4)

    expect(roof.length).toBeGreaterThan(0)
    expect(roof[0].point.y - building.base).toBeGreaterThan(2.6)
    for (const side of [-0.65, 0, 0.65])
      for (const z of [0.25, 1.6, 2.1])
        expect(ray(xyz(side, 1.32, z), inward, 1.5)).toHaveLength(0)

    for (const [side, glazed] of [
      [-2.2, leftWindow],
      [2.2, true],
    ] as const) {
      const hits = ray(xyz(side, 1.6, 1.55), inward, 1.55)

      expect(
        hits.some((h) => meshFixture(h.object).material === FILL.glass),
      ).toBe(glazed)
    }
  },
)

it('原9栋和10栋的门牌在中英文切换时保留原楼号', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { setSignLocale } =
    await import('@/pages/post/components/factory-yard/vendor/yard/kernel/part')

  for (const [name, number, photo] of [
    ['宁静苑2舍', 9, 'nj1.jpg'],
    ['宁静苑3舍', 10, 'nj4.jpg'],
  ] as const) {
    const { place, visitor: student } = visitFixture({
      name,
      use: 'dormitory',
      formerNumber: number,
      entrancePhoto: photo,
    })

    setSignLocale('zh')
    signs.length = 0
    makeBuilding(place, () => 0, student.visit)
    expect(signs).toContain(number + '号学生公寓')
    signs.length = 0
    setSignLocale('en')
    expect(signs).toContain('Residence Hall ' + number)
  }

  setSignLocale('zh')
})

it('宁静苑门前的短台阶与访客的脚步共用标高，平缓地段也保留照片里的台阶', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place, visitor: student } = visitFixture({
    name: '宁静苑3舍',
    use: 'dormitory',
    formerNumber: 10,
    entrancePhoto: 'nj4.jpg',
    entranceSteps: 5,
  })

  const { visit } = student
  const b = makeBuilding(place, () => 0, visit)

  expect(visit.flight?.count).toBe(5)
  expect(visit.flight!.going).toBeCloseTo(0.3)
  expect(visit.flight!.riser).toBeCloseTo(0.15)
  expect(b.group.getObjectByName('entrance-steps')).toBeDefined()

  const routeHeights = new Set<number>()

  for (let i = 0; i <= 100; i++) {
    const d = visit.gate - visit.run + (visit.run * i) / 100
    const p = visit.path.at(d)

    routeHeights.add(b.routeHeight(p.x, p.y, d))
    expect(
      Math.abs(b.walkHeight(p.x, p.y, d) - b.routeHeight(p.x, p.y, d)),
    ).toBeLessThanOrEqual(0.16)
  }

  expect(routeHeights.size).toBe(6)
  expect(Math.max(...routeHeights)).toBeCloseTo(b.base)
})

it.each([
  ['宁静苑2舍', 9, 'nj1.jpg', 2],
  ['宁静苑3舍', 10, 'nj4.jpg', 1],
])(
  '%s 的盆栽落在台阶外侧地面，不挤占进出通道',
  async (name, number, entrancePhoto, count) => {
    const { Box3 } = await import('three')

    const { makeBuilding } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const ground = (x: number, y: number) => x * 0.04 + y * 0.05

    const { place, visitor: student } = visitFixture(
      {
        name,
        use: 'dormitory',
        formerNumber: number,
        entrancePhoto,
        entranceSteps: 5,
      },
      ground,
    )

    const b = makeBuilding(place, ground, student.visit)

    b.group.updateMatrixWorld(true)

    const plants: Object3D[] = []

    b.shell.traverse((o) => {
      if (o.name === 'potted-cycad') plants.push(o)
    })
    expect(plants).toHaveLength(count)
    for (const plant of plants) {
      const box = new Box3().setFromObject(plant)
      const centre = plant.getWorldPosition(new Vector3())

      expect(box.min.y).toBeCloseTo(ground(centre.x, centre.z), 4)
      expect(box.max.y - box.min.y).toBeGreaterThan(0.9)

      const v = student.visit

      const side = Math.abs(
        (centre.x - v.door[0]) * v.u[0] + (centre.z - v.door[1]) * v.u[1],
      )

      expect(side - (box.max.z - box.min.z) / 2).toBeGreaterThan(1.15)
    }
  },
)

it('两栋实景楼的入口在山坡上都留出完整踏面，绘制与步速使用同一段台阶', async () => {
  const { readFileSync: read } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const data = (name: string) =>
    JSON.parse(read('public/media/cqupt-campus/' + name + '.geojson', 'utf8'))

  const model = makeCampus(
    data('campus'),
    read('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const visits = makeTraffic(model)
    .map((a) => a.visit)
    .filter((v) => v?.place.entrancePhoto)

  expect(new Set(visits.map((v) => v!.place.name))).toEqual(
    new Set(['宁静苑2舍', '宁静苑3舍']),
  )
  for (const v of visits) {
    expect(v!.flight!.going).toBeGreaterThanOrEqual(0.28 - 1e-6)
    expect(v!.flight!.riser).toBeGreaterThan(0.1)
    expect(v!.flight!.riser).toBeLessThanOrEqual(0.18)

    const b = makeBuilding(v!.place, model.elevation, v)

    for (const i of [1, v!.flight!.count - 1]) {
      const d = v!.gate - v!.run + i * v!.flight!.going
      const { x, y } = v!.path.at(d)

      expect(b.routeHeight(x, y, d)).toBeCloseTo(
        model.elevation(...v!.outside) + v!.flight!.riser * i,
        3,
      )
    }
  }
})
