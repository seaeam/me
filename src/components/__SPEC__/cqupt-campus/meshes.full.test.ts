// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import type { Object3D } from 'three'
import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import { loadCampusModel } from './read-campus-geometry'
import { requiredFixture } from './required-fixture'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: s.length * 50 }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

// 剖面的描边按屏幕像素绘制，不参与脚下的支撑检测。
function floorSurfaces(floor: Object3D) {
  const surfaces: Object3D[] = []

  floor.traverse((part) => {
    if (part.userData.fill) surfaces.push(part)
  })

  return surfaces
}

it('射线优先命中挡在行人前的墙，墙隐藏后才选中行人', async () => {
  const { Raycaster, BoxGeometry, Mesh, MeshBasicMaterial, Vector3, Group } =
    await import('three')

  const { visibleHit } =
    await import('@/components/cqupt-campus/renderer/picking')

  const wall = new Mesh(new BoxGeometry(3, 3, 0.4), new MeshBasicMaterial())

  const walker = new Mesh(
    new BoxGeometry(0.4, 1.7, 0.3),
    new MeshBasicMaterial(),
  )

  const parent = new Group()

  parent.add(walker)
  wall.position.z = 2
  wall.updateMatrixWorld()
  parent.updateMatrixWorld()

  const ray = new Raycaster(new Vector3(0, 0, 8), new Vector3(0, 0, -1))

  const ids = new Map<Object3D, string>([
    [wall, '建筑'],
    [parent, '房间'],
    [walker, '行人'],
  ])

  expect(visibleHit(ray, [parent, wall], ids)).toBe('建筑')
  wall.visible = false
  expect(visibleHit(ray, [parent, wall], ids)).toBe('行人')
})

it('拾取跳过未展示楼层的整棵子树，不对其中的网格求交', async () => {
  const { BoxGeometry, Group, Mesh, Raycaster, Vector3 } = await import('three')

  const { visibleHit } =
    await import('@/components/cqupt-campus/renderer/picking')

  const upperFloor = new Group()
  const chair = new Mesh(new BoxGeometry())
  const probe = vi.spyOn(chair, 'raycast')
  const ray = new Raycaster(new Vector3(0, 0, 8), new Vector3(0, 0, -1))
  const owners = new Map([[chair, '楼上座椅']])

  upperFloor.add(chair)
  upperFloor.visible = false
  expect(visibleHit(ray, [upperFloor], owners)).toBeNull()
  expect(probe).not.toHaveBeenCalled()
  upperFloor.visible = true
  expect(visibleHit(ray, [upperFloor], owners)).toBe('楼上座椅')
})

it('六层教学楼默认立体叠放，查看三层时上部移开，展开后增大层间距', async () => {
  const { makeBuilding, openSection, displayFloor } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const place: CampusBuilding = {
    id: 'nine',
    name: '第九教学楼',
    kind: 'building',
    levels: 6,
    heightSource: 'illustrated',
    height: 19.8,
    center: [0, 0],
    box: { minX: -12, maxX: 12, minY: -9, maxY: 9 },
    rings: [
      [
        [-12, -9],
        [12, -9],
        [12, 9],
        [-12, 9],
        [-12, -9],
      ],
    ],
  }

  const b = makeBuilding(place, () => 30)

  openSection(b, true)
  expect(b.section!.floors).toHaveLength(6)
  expect(b.section!.floors.map((f) => f.visible)).toEqual(Array(6).fill(true))
  expect(b.section!.floors[5].position.y).toBeCloseTo(16.5)
  displayFloor(b, 3)
  expect(b.section!.floors.map((f) => f.visible)).toEqual([
    true,
    true,
    true,
    false,
    false,
    false,
  ])
  displayFloor(b, -1)
  expect(b.section!.floors[5].visible).toBe(true)
  expect(b.section!.floors[5].position.y).toBeGreaterThan(19.8)
  displayFloor(b, 0)
  expect(b.section!.floors[5].position.y).toBeCloseTo(16.5)
})

it('信科大楼的楼梯访客沿同一座楼梯通过裙楼并登上顶层', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Raycaster, Vector3 } = await import('three')

  const campus = loadCampusModel()

  const place = requiredFixture(
    campus.buildings.find((p) => p.heightSource === 'documented-minimum'),
  )

  const b = makeBuilding(place, campus.elevation)

  openSection(b, true)

  const { floors, climber, stairs, storey } = requiredFixture(b.section)
  const bay = requiredFixture(stairs)
  const podium = requiredFixture(b.podium)
  const landing = floorSurfaces(floors[podium.levels - 1])
  const slab = floorSurfaces(floors[podium.levels])

  expect(slab.length).toBeGreaterThan(0)
  b.group.updateMatrixWorld(true)

  const seen = new Set()
  let crossed = false

  for (let t = 0; t < 400; t += 0.13) {
    const p = requiredFixture(climber).pose(t)

    seen.add(p.floor)
    if (
      p.floor !== podium.levels ||
      p.returning ||
      p.z < storey * (p.floor - 0.9)
    )
      continue

    const ray = new Raycaster(
      new Vector3(p.x, b.base + p.z + 0.08, p.y),
      new Vector3(0, -1, 0),
      0,
      0.2,
    )

    crossed = true
    expect(
      ray
        .intersectObjects(landing, false)
        .some((h) => Math.abs(h.point.y - b.base - p.z) < 0.03),
    ).toBe(true)
  }

  expect(crossed).toBe(true)
  expect(seen.size).toBe(b.levels)

  const ray = new Raycaster(
    new Vector3(
      bay.x + bay.run / 2,
      b.base + storey * podium.levels + 0.05,
      bay.y + bay.width / 4,
    ),
    new Vector3(0, -1, 0),
    0,
    0.15,
  )

  expect(ray.intersectObjects(slab, false)).toHaveLength(0)
})
