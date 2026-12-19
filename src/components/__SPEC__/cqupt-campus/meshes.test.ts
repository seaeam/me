// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import {
  Mesh,
  Group,
  type Object3D,
  type BufferGeometry,
  InterleavedBufferAttribute,
} from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import type {
  CampusBuilding,
  CampusMonument,
  CampusField,
  CampusRoad,
} from '@/components/cqupt-campus/kernel/model-types'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { bounds as footprintBounds } from '@/components/cqupt-campus/kernel/footprint'
import { CampusPath as Path } from '@/components/cqupt-campus/sim/traffic/campus-path'
import type {
  MobileItem,
  SiteItem,
  SceneRoute,
} from '@/components/cqupt-campus/renderer/scene-types'
import { actorDetail } from '@/components/cqupt-campus/renderer/actor-detail'
import { requiredFixture } from './required-fixture'
import { visitFixture } from './visit-fixture'
import { configure } from '@/pages/post/components/factory-yard/platform'

function siteItem(group: Group): SiteItem {
  return {
    group,
    anchor: [0, 0],
    place: { kind: 'monument', id: 'fixture', center: [0, 0] },
    box: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  }
}

function mobileItem(group: Group, kind: string): MobileItem {
  const pose = { x: 0, y: 0, h: 0, speed: 0 }
  const limbs = () => {}

  return {
    place: {
      id: kind,
      kind,
      name: kind,
      english: kind,
      mobile: true,
      pose: () => pose,
    },
    group,
    full: group,
    lite: null,
    anchor: [0, 0],
    pose,
    person: kind === 'student',
    halfLength: 0,
    halfWidth: 0,
    halfTrack: 0,
    halfAxle: 0,
    viewRadius: 0,
    phase: 0,
    clipMaterial: (material) => material,
    limbs,
    signal: null,
    swimLite: null,
    pedalLite: null,
    bodyDetail: actorDetail(
      () => group,
      () => {},
      () => limbs,
    ),
  }
}

function roomBuilding(ring: Coordinate[], name = '') {
  const box = footprintBounds(ring)

  const place: CampusBuilding = {
    id: name,
    name,
    kind: 'building',
    heightSource: 'illustrated',
    height: 4,
    center: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
    box,
    rings: [ring],
  }

  return { place, roof: 4, levels: 1, base: 0 }
}

function fieldFixture(name: string, frame: Coordinate[]): CampusField {
  const box = footprintBounds(frame)

  return {
    id: name,
    kind: 'sport',
    use: 'soccer',
    name,
    frame,
    rings: [frame],
    box,
    center: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
  }
}

function meshOf(node: Object3D | undefined): Mesh<BufferGeometry> {
  if (!(node instanceof Mesh)) throw new Error('Expected a mesh in this scene')

  return node
}

function configureModels(labels: string[] = []) {
  configure({
    colors: {},
    locale: 'zh',
    present() {},
    textureCanvas: () => ({
      getContext: () => ({
        measureText: (s) => ({ width: s.length * 50 }),
        clearRect() {},
        fillText(s) {
          labels.push(s)
        },
      }),
    }),
  })
}

configureModels()

it('校车车头随语言显示校车标识，小城公交仍显示自己的线路号', async () => {
  const labels: string[] = []

  configureModels(labels)

  const { buildCampusActor } =
    await import('@/components/cqupt-campus/models/actor-model')

  const { buildBus } =
    await import('@/pages/post/components/factory-yard/vendor/yard/models/vehicles')

  const { setSignLocale } =
    await import('@/pages/post/components/factory-yard/vendor/yard/kernel/part')

  try {
    buildCampusActor('shuttle')
    expect(labels).toEqual(['校车'])
    setSignLocale('en')
    expect(labels.at(-1)).toBe('SHUTTLE')
    buildCampusActor('shuttle', 3)
    expect(labels.at(-1)).toBe('LINE 3')
    setSignLocale('zh')
    expect(labels.at(-1)).toBe('3 号线')
    setSignLocale('en')
    buildBus()
    expect(labels.at(-1)).toBe('LINE 1')
  } finally {
    configureModels()
  }
})

it('校车前后门打开时有真实门洞，离站关门后门扇封住入口', async () => {
  const { buildCampusActor } =
    await import('@/components/cqupt-campus/models/actor-model')

  const { setShuttleDoors } =
    await import('@/components/cqupt-campus/models/shuttle-body')

  const { Raycaster, Vector3 } = await import('three')
  const bus = buildCampusActor('shuttle')

  const blocked = (x: number) => {
    bus.updateMatrixWorld(true)

    const ray = new Raycaster(
      new Vector3(x, 1.65, 2),
      new Vector3(0, 0, -1),
      0,
      1.25,
    )

    return ray
      .intersectObject(bus, true)
      .some((hit) => hit.object.userData.fill)
  }

  for (const x of [4.05, -0.35]) expect(blocked(x)).toBe(true)

  setShuttleDoors(bus, 1)
  for (const x of [4.05, -0.35]) {
    expect(blocked(x)).toBe(false)
    expect(blocked(x - 1)).toBe(true)
  }

  setShuttleDoors(bus, 0)
  for (const x of [4.05, -0.35]) expect(blocked(x)).toBe(true)
})

it('校园学生使用小城人物的四肢、坐姿和雨伞模型', async () => {
  const { buildCampusActor } =
    await import('@/components/cqupt-campus/models/actor-model')

  const student = buildCampusActor('student', 3)

  for (const piece of ['legL', 'legR', 'armL', 'armR', 'sitLegs', 'umbrella'])
    expect(student.getObjectByName(piece), piece).toBeInstanceOf(Group)
})

it('打开教学楼时保留院落并展示低墙和课桌，关闭时恢复实体外壳', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const place: CampusBuilding = {
    id: 'test',
    name: '第二教学楼',
    kind: 'building',
    heightSource: 'illustrated',
    height: 10,
    center: [0, 0],
    box: { minX: -20, maxX: 20, minY: -15, maxY: 15 },
    rings: [
      [
        [-20, -15],
        [20, -15],
        [20, 15],
        [-20, 15],
        [-20, -15],
      ],
      [
        [-4, -3],
        [-4, 3],
        [4, 3],
        [4, -3],
        [-4, -3],
      ],
    ],
  }

  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  expect(b.shell.visible).toBe(false)
  expect(b.section!.cut.visible).toBe(true)
  expect(b.section!.seats.length).toBeGreaterThan(0)
  expect(
    b.section!.seats.every(([x, y]) => Math.abs(x) > 4 || Math.abs(y) > 3),
  ).toBe(true)
  openSection(b, false)
  expect(b.shell.visible).toBe(true)
  expect(b.section!.cut.visible).toBe(false)
})

it('校车上坡时车头抬起，两侧轮轴同时贴合有横坡的道路', async () => {
  const { Group, Vector3 } = await import('three')

  const { placeRoadVehicle } =
    await import('@/components/cqupt-campus/models/actor-model')

  const g = new Group()
  const slope = (x: number, y: number) => 0.21 * x + 0.06 * y + 80

  placeRoadVehicle(g, { x: 30, y: 15, h: 0.4 }, slope, 3.4, 1.2)
  g.updateMatrixWorld()
  for (const x of [-3.4, 3.4])
    for (const z of [-1.2, 1.2]) {
      const contact = new Vector3(x, 0, z).applyMatrix4(g.matrixWorld)

      expect(contact.y).toBeCloseTo(slope(contact.x, contact.z), 5)
    }
})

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

it.each(['综合服务中心', '滨湖餐厅'])(
  '%s 的公共空间可用小城的长椅或餐桌构件生成座位',
  async (name) => {
    const { makeBuilding, openSection } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const place: CampusBuilding = {
      id: 'fixture',
      kind: 'building',
      name,
      heightSource: 'illustrated',
      height: 6,
      center: [6, 6],
      box: { minX: 0, maxX: 12, minY: 0, maxY: 12 },
      rings: [
        [
          [0, 0],
          [12, 0],
          [12, 12],
          [0, 12],
          [0, 0],
        ],
      ],
    }

    const b = makeBuilding(place, () => 0)

    openSection(b, true)
    expect(b.section!.seats.length).toBeGreaterThan(0)
  },
)

it('腾飞门两道弧梁横跨路面，斜柱和校徽接地并给车身留出净空', async () => {
  const { Box3, Raycaster, Vector3 } = await import('three')

  const { tengfeiGate } =
    await import('@/components/cqupt-campus/world/landmarks/tengfei-gate')

  const place: CampusMonument = {
    id: 'gate',
    name: '腾飞门',
    kind: 'monument',
    center: [50, 10],
  }

  const ground = (x: number, y: number) =>
    23 + (x - 50) * 0.03 + (y - 10) * 0.06

  const item = tengfeiGate(place, ground, ([x, y], h) => [x, y - h])

  item.group.updateMatrixWorld(true)

  const beams = requiredFixture(item.group.getObjectByName('curved-beams'))
  const surfaces: Object3D[] = []

  item.group.traverse((o) => {
    if (o instanceof Mesh && !(o instanceof LineSegments2)) surfaces.push(o)
  })

  expect(item.group.getObjectByName('arrival-map')).toBeDefined()
  expect(item.group.getObjectByName('meeting-bench')).toBeDefined()
  expect(beams.children).toHaveLength(2)
  for (const beam of beams.children) {
    const box = new Box3().setFromObject(beam)
    const x = (box.min.x + box.max.x) / 2
    const ray = new Raycaster(new Vector3(x, 50, 10), new Vector3(0, -1, 0))
    const hit = ray.intersectObjects(surfaces)[0]

    expect(hit.point.y - ground(x, 10)).toBeGreaterThan(5)
  }

  for (const y of [7.5, 10, 12.5]) {
    const clearance = new Raycaster(
      new Vector3(44, ground(50, y) + 2.7, y),
      new Vector3(1, 0, 0),
      0,
      12,
    )

    expect(clearance.intersectObjects(surfaces)).toHaveLength(0)
  }

  for (const name of ['inclined-pier', 'crest-plinth']) {
    const box = new Box3().setFromObject(
      requiredFixture(item.group.getObjectByName(name)),
    )

    expect(box.min.y).toBeLessThanOrEqual(
      ground(50, (box.min.z + box.max.z) / 2) + 0.12,
    )
    expect(box.max.y - box.min.y).toBeGreaterThan(4)
  }

  expect(item.box.maxX).toBeGreaterThan(item.box.minX)
})

it('数字图书馆正面的双语铭牌、斜顶和挑出墙面的雨棚随外壳一起揭开', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Box3 } = await import('three')
  const labels: string[] = []

  configureModels(labels)

  const place: CampusBuilding = {
    id: 'fixture',
    name: '数字图书馆',
    kind: 'building',
    heightSource: 'illustrated',
    height: 22,
    center: [32, 16],
    box: { minX: 0, maxX: 64, minY: 0, maxY: 32 },
    rings: [
      [
        [0, 0],
        [0, 32],
        [64, 32],
        [64, 0],
        [0, 0],
      ],
    ],
  }

  const b = makeBuilding(place, (x) => x * 0.1)

  expect(labels).toEqual(['数字图书馆', 'DIGITAL LIBRARY'])

  const front = requiredFixture(b.shell.getObjectByName('library-front'))
  const box = new Box3().setFromObject(front)

  expect(box.max.y).toBeCloseTo(b.base + place.height)
  expect(box.max.z).toBeGreaterThan(place.box.maxY + 2)
  expect(b.roof).toBeLessThan(box.max.y)

  const vertices = meshOf(
    front.children.find((o) => o.userData.fill === 'body'),
  ).geometry.attributes.position

  expect(
    Array.from({ length: vertices.count }, (_, i) => i).some(
      (i) =>
        vertices.getZ(i) > place.box.maxY + 2 &&
        vertices.getY(i) < b.base - 0.8,
    ),
  ).toBe(true)
  openSection(b, true)
  expect(front.parent!.visible).toBe(false)
  expect(b.section!.storey * b.levels + b.base).toBeCloseTo(b.roof)
})

it('凹坡上的墙脚跟随地形折线，揭开外壳后底层楼板仍由基座承托', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const place: CampusBuilding = {
    id: 'fixture',
    name: '教学楼',
    kind: 'building',
    heightSource: 'illustrated',
    height: 12,
    center: [25, 8],
    box: { minX: 0, maxX: 50, minY: 0, maxY: 16 },
    rings: [
      [
        [0, 0],
        [50, 0],
        [50, 16],
        [0, 16],
        [0, 0],
      ],
    ],
  }

  const b = makeBuilding(place, (x) => 8 + Math.abs(x - 25) * 0.48)
  const plinth = requiredFixture(b.group.getObjectByName('foundation'))

  expect(plinth).toBeDefined()

  const triangles = meshOf(
    plinth.children.find((o) => o.userData.fill === 'body'),
  ).geometry.attributes.position

  const bottom = Array.from({ length: triangles.count }, (_, i) => [
    triangles.getX(i),
    triangles.getY(i),
    triangles.getZ(i),
  ])

  expect(
    bottom.some(([x, h, z]) => x === 25 && h <= 8 && h > 7 && z === 0),
  ).toBe(true)
  expect(Math.max(...bottom.map((p) => p[1]))).toBeCloseTo(b.base)

  openSection(b, true)
  expect(plinth.visible).toBe(true)
  expect(b.shell.visible).toBe(false)
})

it('校车选中后仅标出前方的虚线和终点环，折返时指回另一站', async () => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const { LINE } =
    await import('@/pages/post/components/factory-yard/vendor/yard/theme')

  const path = { length: 16, at: (s: number) => ({ x: s, y: 0, h: 0 }) }
  const route = selectedRoute(path, (x) => x * 0.1, 'shuttle')

  for (const returning of [false, true]) {
    const end = returning ? 0 : 16

    expect(route.update({ distance: 8.1, returning })).toEqual([end, 0])

    const line = route.line

    expect(line.isLineSegments2).toBe(true)
    expect(line.material).toBe(LINE.live)

    const { instanceStart: a, instanceEnd: b } = line.geometry.attributes

    const nose = 8.1 + (returning ? -5.7 : 5.7)

    expect(a.getX(0)).toBeCloseTo(nose)
    expect(b.getX(0)).toBeCloseTo(nose + (returning ? -0.8 : 0.8))

    const count = line.geometry.instanceCount

    for (let i = 0; i < count - 32; i++) {
      expect((b.getX(i) - a.getX(i)) * (returning ? -1 : 1)).toBeGreaterThan(0)
      expect(a.getY(i)).toBeCloseTo(a.getX(i) * 0.1 + 0.24)
    }

    for (let i = count - 32; i < count; i++) {
      expect(Math.hypot(a.getX(i) - end, a.getZ(i))).toBeCloseTo(3.2)
      expect(a.getY(i)).toBeCloseTo(a.getX(i) * 0.1 + 0.24)
    }
  }
})

it('学生穿过的一层门洞在外墙与剖面都畅通，楼上同一位置仍有墙', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Raycaster, Vector3 } = await import('three')

  const { place, visitor: actor } = visitFixture()

  const b = makeBuilding(place, () => 0, actor.visit)
  const { door, n } = actor.visit

  const blocked = (group: Object3D, h: number) => {
    b.group.updateMatrixWorld(true)

    const ray = new Raycaster(
      new Vector3(door[0] - 2 * n[0], h, door[1] - 2 * n[1]),
      new Vector3(n[0], 0, n[1]),
      0,
      3.3,
    )

    return ray
      .intersectObject(group, true)
      .some((hit) => hit.object.userData.fill)
  }

  expect(blocked(b.shell, b.base + 1.1)).toBe(false)
  expect(blocked(b.shell, b.base + 5.1)).toBe(true)
  openSection(b, true)
  expect(blocked(b.section!.floors[0], b.base + 0.65)).toBe(false)
  expect(blocked(b.section!.floors[1], b.base + 4.65)).toBe(true)
  expect(b.section!.floors[0].getObjectByName('visit-table')).toBeDefined()
})

it('有横坡的示意坡道上，行人脚下和跟随路线所在的高度都贴合面片', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const { Raycaster, Vector3 } = await import('three')
  const elevation = (x: number, y: number) => y * 0.008

  const { place, visitor: actor } = visitFixture({}, elevation)

  const b = makeBuilding(place, elevation, actor.visit)

  const path = requiredFixture(actor.path)

  const d = actor.visit.gate - 2.4,
    p = path.at(d)

  const hit = requiredFixture(
    new Raycaster(new Vector3(p.x, 50, p.y), new Vector3(0, -1, 0))
      .intersectObject(
        requiredFixture(b.group.getObjectByName('visit-ramp')),
        true,
      )
      .find((h) => h.object.userData.fill),
  )

  expect(b.walkHeight(p.x, p.y, d)).toBeCloseTo(hit.point.y, 4)

  const route = selectedRoute(path, b.walkHeight, 'student')

  route.update({ distance: 0 })

  const line = route.line.geometry.attributes.instanceStart
  let count = 0

  for (let i = 0; i < route.line.geometry.instanceCount - 32; i++) {
    const distance = i * 1.6

    if (distance > actor.visit.gate - 3.5 && distance < actor.visit.gate) {
      expect(line.getY(i)).toBeCloseTo(
        b.walkHeight(line.getX(i), line.getZ(i), distance) + 0.24,
        4,
      )
      count++
    }
  }

  expect(count).toBeGreaterThan(1)
})

it('公共教学楼上下层用折返梯与平台相连，楼板为梯段留洞，顶层不再向上延伸', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Raycaster, Vector3 } = await import('three')
  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)

  const { floors, stairs, storey } = requiredFixture(b.section)

  const bay = requiredFixture(stairs)

  expect(stairs).toBeDefined()
  expect(
    floors.slice(0, -1).every((f) => f.getObjectByName('stair-flight')),
  ).toBe(true)
  expect(
    requiredFixture(floors.at(-1)).getObjectByName('stair-flight'),
  ).toBeUndefined()
  b.group.updateMatrixWorld(true)

  const at = (group: Object3D, x: number, y: number) => {
    const ray = new Raycaster(
      new Vector3(x, b.top + 2, y),
      new Vector3(0, -1, 0),
    )

    return ray
      .intersectObject(group, true)
      .filter((h) => h.object.userData.fill)
      .map((h) => h.point.y)
  }

  const x = bay.x + 0.5 * bay.run,
    y = bay.y + 0.65

  expect(
    at(requiredFixture(floors[0].getObjectByName('storey')), x, y),
  ).toEqual([])
  expect(at(floors[0], x, y).some((h) => Math.abs(h - b.base) < 0.01)).toBe(
    true,
  )
  expect(
    at(floors[1], x, y).some((h) => Math.abs(h - (b.base + storey)) < 0.01),
  ).toBe(false)

  const flight = requiredFixture(floors[0].getObjectByName('stair-flight'))

  expect(
    Math.max(...at(flight, bay.x + bay.run + 0.45, bay.y + 1.3)),
  ).toBeCloseTo(b.base + storey / 2)
  expect(Math.max(...at(flight, x, y))).toBeLessThan(b.base + storey / 2)
  expect(Math.max(...at(flight, x, bay.y + 2.15))).toBeGreaterThan(
    b.base + storey / 2,
  )
})

it('同一位楼梯访客经过各层平台再返回，鞋底高度与阶面一致', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Raycaster, Vector3 } = await import('three')
  const { place } = visitFixture()
  const building = makeBuilding(place, () => 0)

  openSection(building, true)

  const section = requiredFixture(building.section)

  expect(section.climber).toBeDefined()

  const levels = new Set(),
    actions = new Set()

  building.group.updateMatrixWorld(true)

  const surfaces: Object3D[] = []

  section.cut.traverse((object) => {
    if (object.userData.fill) surfaces.push(object)
  })

  for (let t = 0; t < 100; t += 0.23) {
    const p = requiredFixture(section.climber).pose(t)

    levels.add(p.floor)
    actions.add(p.activity)

    const hits = new Raycaster(
      new Vector3(p.x, building.base + p.z + 0.03, p.y),
      new Vector3(0, -1, 0),
      0,
      0.06,
    ).intersectObjects(surfaces, false)

    expect(hits.length, '足下应有踏步或楼板 t=' + t).toBeGreaterThan(0)
  }

  expect([...levels].sort()).toEqual([1, 2, 3])
  expect(actions).toEqual(new Set(['ascending', 'descending']))
})

it.each(['ascending', 'descending'])(
  '楼梯访客 %s 时从鞋底沿真实踏步画到本段平台',
  async (activity) => {
    const { stairWalk } =
      await import('@/components/cqupt-campus/world/buildings/stairs')

    const { selectedRoute } =
      await import('@/components/cqupt-campus/renderer/selected-route')

    const bay = {
      length: 5.1,
      hole: [],
      x: 10,
      y: 12,
      run: 2.9,
      steps: 10,
      width: 2.8,
      storey: 3.6,
    }

    const walk = stairWalk(bay, 3)
    const levelLength = 2 * (bay.run + 1.1 + bay.width / 2)
    const s = levelLength + 1.95
    const p = walk((activity === 'ascending' ? s : 4 * levelLength - s) / 0.88)

    expect(p.activity).toBe(activity)
    expect(p.route).toBeDefined()

    const ground = (_: number, __: number, distance = 0) =>
      (p.floor - 1) * bay.storey + p.route.heightAt(distance)

    const trace = selectedRoute(p.route, ground, 'guest')

    try {
      trace.update(p, 0)
      expect(trace.line.visible).toBe(true)

      const verts = trace.line.geometry.attributes.instanceStart

      expect(verts.getX(0)).toBeCloseTo(p.x)
      expect(verts.getY(0)).toBeCloseTo(p.z + 0.24)
      expect(verts.getZ(0)).toBeCloseTo(p.y)

      const end = p.route.at(p.returning ? 0 : p.route.length)

      const ring = trace.line.geometry.instanceCount - 32

      expect(verts.getX(ring)).toBeCloseTo(end.x + 1.1)
      expect(verts.getZ(ring)).toBeCloseTo(end.y)
      expect(verts.getY(ring)).toBeCloseTo(
        (p.floor - Number(p.returning)) * bay.storey + 0.24,
      )
    } finally {
      trace.dispose()
    }
  },
)

it('普通行人从走路到坐下再起身，渲染器每次只看到一种腿', async () => {
  const { buildCampusActor, limbPose } =
    await import('@/components/cqupt-campus/models/actor-model')

  const person = buildCampusActor('student', 0).clone()
  const animate = limbPose(person)

  const legs = () => {
    const names: string[] = []

    person.traverseVisible((part) => {
      if (['legL', 'legR', 'sitLegs'].includes(part.name)) names.push(part.name)
    })

    return names
  }

  // Ordinary street walkers have no seated field on their pose.
  animate(1, true, undefined, false)
  expect(legs()).toEqual(['legL', 'legR'])
  expect(
    requiredFixture(person.getObjectByName('legL')).rotation.z,
  ).toBeCloseTo(Math.sin(1) / 2)
  animate(1, false, true, false)
  expect(legs()).toEqual(['sitLegs'])
  animate(1, false, undefined, false)
  expect(legs()).toEqual(['legL', 'legR'])
})

it('步行终点显示行人大小的圆环，入座后收起线路', async () => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const path = {
    length: 9,
    at: (s: number) => ({ x: 0, y: s, h: Math.PI / 2 }),
  }

  const route = selectedRoute(path, () => 0, 'student')

  expect(route.update({ distance: 1, x: 0.45, y: 1 })).toBeNull()

  const positions = route.line.geometry.attributes.instanceStart

  expect(positions.getX(0)).toBeCloseTo(0.45)
  expect(positions.getZ(0)).toBeCloseTo(1)
  expect(positions.getX(route.line.geometry.instanceCount - 32)).toBeCloseTo(
    1.1,
  )
  route.update({ distance: 9, seated: true })
  expect(route.line.visible).toBe(false)
})

it('移动选框按模型的世界尺寸留边，室内上层选框随楼层移动', async () => {
  const { Group, Mesh, BoxGeometry } = await import('three')

  const { selectionOutline } =
    await import('@/components/cqupt-campus/renderer/selection-outline')

  const { LINE } =
    await import('@/pages/post/components/factory-yard/vendor/yard/theme')

  const floor = new Group(),
    group = new Group()

  const box = new Mesh(new BoxGeometry(4, 2, 1))

  box.position.y = 1
  group.add(box)
  floor.add(group)
  floor.position.set(35, 11, 20)

  const reticle = selectionOutline(() => 0)

  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture()
  const item = mobileItem(group, 'student')

  item.building = {
    ...makeBuilding(place, () => 0),
    box: place.box,
    anchor: place.center,
  }
  item.footHeight = 11

  reticle.update(item)
  expect(reticle.line.isLineSegments2).toBe(true)
  expect(reticle.line.material).toBe(LINE.live)

  const start = reticle.line.geometry.attributes.instanceStart

  expect(start.getX(0) + reticle.line.position.x).toBeCloseTo(32.2)
  expect(start.getZ(0) + reticle.line.position.z).toBeCloseTo(18.7)
  expect(start.getY(0) + reticle.line.position.y).toBeCloseTo(11.06)
  floor.position.x += 9
  reticle.update(item)
  expect(
    reticle.line.geometry.attributes.instanceStart.getX(0) +
      reticle.line.position.x,
  ).toBeCloseTo(41.2)
  reticle.update(null)
  expect(reticle.line.visible).toBe(false)
})

it('走动时握伞的手保持在伞柄上，收伞后手臂恢复摆动', async () => {
  const { buildCampusActor, limbPose } =
    await import('@/components/cqupt-campus/models/actor-model')

  const { Vector3 } = await import('three')
  const g = buildCampusActor('student', 2)

  const arm = requiredFixture(g.getObjectByName('armR')),
    cover = requiredFixture(g.getObjectByName('umbrella'))

  const pose = limbPose(g)

  for (const phase of [0, 1, 3]) {
    pose(phase, true, false, true)

    const hand = requiredFixture(
      g.getObjectByName('umbrellaHand'),
    ).getWorldPosition(new Vector3())

    expect(arm.visible).toBe(false)

    const grip = cover.localToWorld(new Vector3(0.08, 1.25, -0.22))

    expect(cover.visible).toBe(true)
    expect(hand.distanceTo(grip)).toBeLessThan(0.025)

    const top = cover.localToWorld(new Vector3(0.08, 2.2, -0.22))

    expect(Math.hypot(top.x, top.z)).toBeLessThan(0.4)
  }

  pose(1, true, false, false)
  expect(cover.visible).toBe(false)
  expect(arm.visible).toBe(true)
  expect(arm.rotation.z).toBeCloseTo(Math.sin(1) * 0.35)
})

it('点开建筑时剖面一起高亮，室内访客的线条仍可单独选中', async () => {
  const { setOutline } =
    await import('@/components/cqupt-campus/renderer/selection-outline')

  const { Part } =
    await import('@/pages/post/components/factory-yard/vendor/yard/kernel/part')

  const { LINE } =
    await import('@/pages/post/components/factory-yard/vendor/yard/theme')

  const build = (name: string) => new Part().box(0, 0, 0, 1, 1, 1).build(name)

  const room = build('room'),
    guest = build('guest')

  const furniture = build('inside')

  room.add(guest, furniture)

  const owner = { ...siteItem(room), shell: room },
    person = siteItem(guest)

  const owners = new Map([
    [room, owner],
    [guest, person],
  ])

  setOutline(owner, owners, true)

  const edge = (group: Object3D) =>
    requiredFixture(
      group.children.find(
        (m): m is LineSegments2 =>
          m instanceof LineSegments2 && m.userData.line === 'line',
      ),
    )

  expect(edge(room).material).toBe(LINE.live)
  expect(edge(furniture).material).toBe(LINE.line)
  expect(edge(guest).material).toBe(LINE.line)
  setOutline(owner, owners, false)
  setOutline(person, owners, true)
  expect(edge(room).material).toBe(LINE.line)
  expect(edge(guest).material).toBe(LINE.live)
})

it.each([
  ['明志苑学生宿舍', 'bunks', 'partitions'],
  ['第九教学楼', 'tiered-seating', 'partitions'],
  ['滨湖餐厅', 'serving-counter', 'dining-tables'],
  ['数字图书馆', 'shelves', 'reading-desks'],
  ['实验楼A栋', 'workbenches', 'partitions'],
])('%s 剖面按用途绘制独立房间或公共设施', async (name, piece, second) => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ name })
  const building = makeBuilding(place, () => 0)

  openSection(building, true)

  const floor = building.section!.floors[0]

  for (const key of [piece, second]) {
    const model = floor.getObjectByName(key)

    expect(model?.children.length).toBeGreaterThan(0)
  }

  if (piece === 'tiered-seating')
    expect(
      Math.max(...building.section!.seats.map((s) => s[3] ?? 0)),
    ).toBeGreaterThan(0.2)
})

it('路灯立于道路外侧，使用小城的夜灯材质，交叉口不立灯杆', async () => {
  const { streetLights } =
    await import('@/components/cqupt-campus/world/campus-scenery')

  const roads: CampusRoad[] = [
    {
      id: 'east-west',
      kind: 'road',
      use: 'service',
      points: [
        [-60, 0],
        [60, 0],
      ],
    },
    {
      id: 'north-south',
      kind: 'road',
      use: 'residential',
      points: [
        [0, -60],
        [0, 60],
      ],
    },
  ]

  const result = streetLights({
    boundary: [
      [-70, -70],
      [70, -70],
      [70, 70],
      [-70, 70],
    ],
    roads,
    buildings: [],
    fields: [],
    elevation: () => 33,
  })

  expect(result.posts.length).toBeGreaterThan(3)
  expect(
    result.posts.every(([x, y]) => Math.min(Math.abs(x), Math.abs(y)) > 4.5),
  ).toBe(true)
  expect(result.group.children.some((m) => m.userData.fill === 'lamp')).toBe(
    true,
  )
})
it('太极长边的带顶看台和风华的主席台使用可见的阶梯、通道和顶棚', async () => {
  const { spectatorStand } =
    await import('@/components/cqupt-campus/world/sports/spectator-stand')

  for (const name of ['太极运动场', '风华运动场']) {
    const field = fieldFixture(name, [
      [0, 0],
      [170, 0],
      [170, 100],
      [0, 100],
    ])

    const stand = spectatorStand(field, () => 20)

    for (const part of ['seating-tiers', 'canopy', 'aisles'])
      expect(stand.getObjectByName(part)?.children.length).toBeGreaterThan(0)
  }
})

it.each(['太极运动场', '风华运动场'])(
  '%s 主看台中央是水平主席台，两翼座席逐排升高',
  async (name) => {
    const { spectatorStand } =
      await import('@/components/cqupt-campus/world/sports/spectator-stand')

    const { Raycaster, Vector3 } = await import('three')

    const field = fieldFixture(name, [
      [0, 0],
      [100, 0],
      [100, 180],
      [0, 180],
    ])

    const stand = spectatorStand(field, () => 0)
    const taiji = name === '太极运动场'

    const surface = (depth: number, along: number) => {
      const x = taiji ? depth : 100 - depth

      const ray = new Raycaster(
        new Vector3(x, 4.2, along),
        new Vector3(0, -1, 0),
      )

      return ray
        .intersectObject(stand, true)
        .find((h) => h.object.userData.fill)?.point.y
    }

    stand.updateMatrixWorld(true)

    const front = taiji ? 9.1 : 5.1
    const h = requiredFixture(surface(front, 90))

    expect(h).toBeGreaterThan(1)
    expect(surface(front - 1.8, 90)).toBeCloseTo(h)
    expect(surface(2.1, 55)).toBeGreaterThan(
      requiredFixture(surface(front, 55)) + 0.6,
    )
    if (taiji) expect(surface(2.1, 90)).toBeGreaterThan(h + 0.5)
    else expect(surface(2.1, 90)).toBeCloseTo(h)
  },
)

it('选中太极看台时高亮雨棚轮廓，成排座椅保留细节线', async () => {
  const { spectatorStand } =
    await import('@/components/cqupt-campus/world/sports/spectator-stand')

  const { setOutline } =
    await import('@/components/cqupt-campus/renderer/selection-outline')

  const { LINE } =
    await import('@/pages/post/components/factory-yard/vendor/yard/theme')

  const group = spectatorStand(
    fieldFixture('太极运动场', [
      [0, 0],
      [100, 0],
      [100, 180],
      [0, 180],
    ]),
    () => 0,
  )

  setOutline(siteItem(group), new Map(), true)

  const lines = (name: string) =>
    requiredFixture(group.getObjectByName(name))
      .children.filter((m) => m instanceof LineSegments2)
      .map((m) => m.material)

  expect(lines('canopy')).toContain(LINE.live)
  expect(lines('grandstand-seats')).toContain(LINE.detail)
  expect(lines('grandstand-seats')).not.toContain(LINE.live)
})

it('信科大楼的主塔从裙楼上收进，上层剖面与主塔占地一致', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Box3, Vector3 } = await import('three')

  const { place } = visitFixture({
    name: '信科大楼',
    heightSource: 'documented-minimum',
    height: 66.5,
    levels: 19,
  })

  const b = makeBuilding(place, () => 0)

  const size = (o: Object3D) =>
    new Box3().setFromObject(o).getSize(new Vector3())

  expect(b.shell.getObjectByName('tower-crown')).toBeTruthy()
  openSection(b, true)
  expect(b.section!.floors).toHaveLength(19)

  const lower = size(b.section!.floors[0]),
    upper = size(b.section!.floors[18])

  expect(upper.x).toBeLessThan(lower.x * 0.8)
  expect(upper.z).toBeLessThan(lower.z * 0.8)
})

it('信科大楼的楼梯访客沿同一座楼梯通过裙楼并登上顶层', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Raycaster, Vector3 } = await import('three')

  const campus = makeCampus(
    JSON.parse(
      readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
    ),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  )

  const place = requiredFixture(
    campus.buildings.find((p) => p.heightSource === 'documented-minimum'),
  )

  const b = makeBuilding(place, campus.elevation)

  openSection(b, true)

  const { floors, climber, stairs, storey } = requiredFixture(b.section)
  const bay = requiredFixture(stairs)
  const podium = requiredFixture(b.podium)
  const transition = floors[podium.levels - 1]

  expect(transition.getObjectByName('stair-flight')).toBeDefined()
  b.group.updateMatrixWorld(true)

  const seen = new Set()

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

    expect(
      ray
        .intersectObject(transition, true)
        .some(
          (h) =>
            h.object.userData.fill && Math.abs(h.point.y - b.base - p.z) < 0.03,
        ),
    ).toBe(true)
  }

  expect(seen.size).toBe(b.levels)

  const slab = floors[podium.levels]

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

  expect(
    ray.intersectObject(slab, true).filter((h) => h.object.userData.fill),
  ).toHaveLength(0)
})

it('信科大楼主立面的长窗连贯，屋顶挑檐伸出玻璃外墙', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Box3, Raycaster, Vector3 } = await import('three')

  const { place } = visitFixture({
    name: '信科大楼',
    heightSource: 'documented-minimum',
    levels: 20,
    height: 66,
  })

  const tower = makeBuilding(place, () => 0)

  tower.group.updateMatrixWorld(true)

  const upper = requiredFixture(tower.upper)
  const box = upper.place.box
  // The long east elevation of this rectangular fixture faces the viewer.
  const glass = []

  for (let z = box.minY + 1; z < box.maxY - 1; z += 0.35) {
    const ray = new Raycaster(
      new Vector3(box.maxX + 2, tower.roof - 1, z),
      new Vector3(-1, 0, 0),
    )

    glass.push(
      ray.intersectObject(upper.shell, true).find((h) => h.object.userData.fill)
        ?.object.userData.fill,
    )
  }

  expect(glass.every((t) => t === 'glass' || t === 'window')).toBe(true)

  const crown = new Box3().setFromObject(
    requiredFixture(tower.shell.getObjectByName('tower-crown')),
  )

  expect(crown.max.x).toBeGreaterThan(box.maxX + 0.5)
  expect(crown.min.y).toBeGreaterThanOrEqual(tower.roof - 0.1)
})

it('信科大楼的带窗在开放时段局部透光，深夜熄灭', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { place } = visitFixture({
    name: '信科大楼',
    use: 'university',
    heightSource: 'documented-minimum',
    levels: 20,
    height: 66,
  })

  const tower = makeBuilding(place, () => 0)
  const lights = facadeLights(tower)

  const count = (hour: number) => {
    lights(hour, 0)

    return requiredFixture(tower.upper)
      .shell.children.filter((m) => m.userData.fill === 'window')
      .flatMap((m) => meshOf(m).geometry.groups)
      .reduce((n, g) => n + (g.materialIndex === 0 ? g.count : 0), 0)
  }

  expect(count(14)).toBeGreaterThan(0)
  expect(count(2)).toBe(0)
})

it('小城与校园的同一路段共用终点圆环，驶出地图后不留引导线', async () => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const { routeGeometry } =
    await import('@/pages/post/components/factory-yard/vendor/yard/kernel/selection')

  const path = new Path([
    [0, 0],
    [30, 0],
  ])

  expect(
    requiredFixture(routeGeometry({ path, s: 4, next: [30, 0] }, true)).points
      .length,
  ).toBeGreaterThan(32 * 6)

  const route = selectedRoute(path, () => 0, 'car')

  route.update({ distance: 4 }, 0)
  expect(route.line.visible).toBe(true)
  route.update({ distance: 30, hidden: true }, 0.01)
  expect(route.line.visible).toBe(false)
})

it('夜深后图书馆与餐厅熄灯，宿舍只有少数稳定亮窗，街灯照亮路面', async () => {
  const { litWindows, lightPools } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  for (const name of ['数字图书馆', '滨湖餐厅'])
    expect(litWindows(visitFixture({ id: name, name }).place, 1, 0, 80)).toBe(0)

  const hall = visitFixture({
    use: 'dormitory',
    id: 'hall',
    name: '宁静苑4舍',
  }).place

  const late = Array.from({ length: 9 }, (_, d) => litWindows(hall, 1, d, 80))

  expect(Math.max(...late)).toBeGreaterThan(0)
  expect(Math.max(...late)).toBeLessThanOrEqual(3)
  expect(new Set(late).size).toBeGreaterThan(1)
  expect(litWindows(hall, 1, 3, 80)).toBe(litWindows(hall, 1.01, 3, 80))

  const pools = lightPools([[0, 0, 1, 0]], (x, y) => 0.1 * x + 0.2 * y)

  expect(pools.children.length).toBeGreaterThan(0)
  pools.userData.setDusk(0)
  expect(pools.visible).toBe(false)
  pools.userData.setDusk(1)
  expect(pools.visible).toBe(true)
})

it.each([
  ['shuttle', 'boarding'],
  ['van', 'delivering'],
  ['car', 'offCampus'],
  ['cycle', 'resting'],
  ['student', 'closed'],
])('%s 到站或行程结束时不显示上一段路线', async (kind, activity) => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const path = new Path(
    [
      [0, 0],
      [24, 0],
      [24, 16],
    ],
    2,
  )

  const route = selectedRoute(path, () => 0, kind)

  route.update({ distance: 5, speed: 3, x: 5, y: 0 }, 0)
  expect(route.line.visible).toBe(true)
  expect(
    route.update(
      { distance: path.length, activity, waiting: true, speed: 0 },
      0.05,
    ),
  ).toBeNull()
  expect(route.line.visible).toBe(false)
})

it('人物从实处沿尚未完成的转弯步行，校车返程指向起点，小汽车路线不冒出站点圆环', async () => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const path = new Path(
    [
      [0, 0],
      [20, 0],
      [20, 18],
    ],
    0.5,
  )

  const segment = (kind: string) => selectedRoute(path, () => 0, kind)
  const student = segment('student')

  student.update({ distance: 8, x: 8, y: 2 }, 0)

  const start = student.line.geometry.getAttribute('instanceStart')

  expect([start.getX(0), start.getZ(0)]).toEqual([8, 2])
  expect(
    segment('shuttle').update({ distance: 12, returning: true }, 0),
  ).toEqual([0, 0])
  expect(segment('car').update({ distance: 12 }, 0)).toBeNull()
})

it('阶梯教室的成排座椅面向板书，留中央通道，四人寝有四个独立书桌位', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const inside = (width: number, depth: number, kind: string) => {
    const ring: Coordinate[] = [
      [0, 0],
      [width, 0],
      [width, depth],
      [0, depth],
      [0, 0],
    ]

    return roomInterior(roomBuilding(ring), kind, null, undefined)
  }

  const lecture = inside(15, 10, 'class')

  expect(lecture.seats.length).toBeGreaterThanOrEqual(24)
  expect(new Set(lecture.seats.map((s) => s[3])).size).toBeGreaterThanOrEqual(4)
  expect(inside(6.4, 7, 'dorm').seats).toHaveLength(4)
})

it('智慧教室剖面在座位前面保留教学屏、书写板和讲台控制屏', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Box3 } = await import('three')

  const { place } = visitFixture({
    name: '第四教学楼',
    teachingFacility: 'smart-classroom',
  })

  const building = makeBuilding(place, () => 0)

  openSection(building, true)

  const [ground, ...upper] = building.section!.floors

  const bounds = (name: string) => {
    const item = requiredFixture(ground.getObjectByName(name))

    expect(item, name).toBeDefined()

    return new Box3().setFromObject(item)
  }

  expect(building.section!.teachingRoom).toHaveLength(4)

  const screen = bounds('teaching-display')
  const board = bounds('writing-board')
  const console = bounds('lectern-display')
  const camera = bounds('document-camera')

  expect(camera.max.y).toBeGreaterThan(console.max.y)
  expect(
    camera.max.x < console.min.x ||
      camera.min.x > console.max.x ||
      camera.max.z < console.min.z ||
      camera.min.z > console.max.z,
  ).toBe(true)

  const { Raycaster, Vector3 } = await import('three')
  const middle = screen.getCenter(new Vector3())

  const ray = new Raycaster(
    new Vector3(middle.x, screen.max.y + 1, middle.z),
    new Vector3(0, -1, 0),
  )

  expect(
    ray.intersectObject(
      requiredFixture(ground.getObjectByName('teaching-display')),
    ).length,
  ).toBeGreaterThan(0)
  expect(
    ray.intersectObject(
      requiredFixture(ground.getObjectByName('writing-board')),
    ),
  ).toHaveLength(0)
  expect(board.max.y).toBeGreaterThan(console.max.y)
  expect(screen.max.y).toBeGreaterThan(console.max.y)
  expect(
    upper.every((floor) => !floor.getObjectByName('teaching-display')),
  ).toBe(true)
  expect(building.section!.seats.length).toBeGreaterThan(24)
})

it('分组教室的七桌各配一屏，学生在平地相向而坐，入口直通中央通道', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const { Raycaster, Vector3 } = await import('three')

  const ring: Coordinate[] = [
    [0, 0],
    [13.6, 0],
    [13.6, 9.6],
    [0, 9.6],
    [0, 0],
  ]

  const { furniture, seats } = roomInterior(
    roomBuilding(ring),
    'class',
    null,
    'group-classroom',
  )

  expect(seats).toHaveLength(28)
  expect(seats.every((p) => p[3] === 0)).toBe(true)

  const tables = requiredFixture(furniture.getObjectByName('discussion-tables'))
  const displays = requiredFixture(furniture.getObjectByName('group-displays'))

  expect(displays).toBeDefined()
  expect(furniture.getObjectByName('tiered-seating')).toBeUndefined()

  const hit = (object: Object3D, x: number, y: number) =>
    new Raycaster(new Vector3(x, 4, y), new Vector3(0, -1, 0)).intersectObject(
      object,
    ).length > 0

  for (let i = 0; i < seats.length; i += 4) {
    const group = seats.slice(i, i + 4)
    const x = group.reduce((n, s) => n + s[0], 0) / 4
    const y = group.reduce((n, s) => n + s[1], 0) / 4

    expect(hit(tables, x, y)).toBe(true)
    expect(
      group.every(
        ([sx, sy, h]) => (x - sx) * Math.cos(h) + (y - sy) * Math.sin(h) > 0.7,
      ),
    ).toBe(true)
    expect(
      Array.from({ length: 4 }, (_, n) => (n * Math.PI) / 2).some((h) =>
        hit(displays, x + 1.24 * Math.cos(h), y + 1.24 * Math.sin(h)),
      ),
    ).toBe(true)
  }

  for (let y = 3.9; y < 8.95; y += 0.25) {
    for (const x of [6.15, 6.65, 7.15]) {
      expect(hit(tables, x, y) || hit(displays, x, y)).toBe(false)
    }
  }
})

it('同班学生在一间研讨教室分桌就座，上课期间保留各自的座位', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { contains, makeCampus } =
    await import('@/components/cqupt-campus/kernel/model')

  const { readFileSync } = await import('node:fs')

  const { positionOccupant } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const geo = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    geo('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    geo('atlas'),
  )

  const place = requiredFixture(
    campus.buildings.find((p) => p.name === '第五教学楼'),
  )

  const building = makeBuilding(place, campus.elevation)

  openSection(building, true)

  const { visitors, teachingRoom, seats } = requiredFixture(building.section)
  const room = requiredFixture(teachingRoom)
  const classroom = seats.filter((s) => contains([s[0], s[1]], room))

  const students = visitors.filter(
    (person) =>
      person.floor === 1 && contains([person.seat[0], person.seat[1]], room),
  )

  const seated = new Set(students.map((person) => person.seat))

  expect(classroom).toHaveLength(28)
  expect(seats.length).toBeGreaterThan(classroom.length)
  expect(seated.size).toBe(students.length)
  for (const student of students) {
    const pose = positionOccupant(student, building, 15, 10.5)

    expect(pose.activity).toBe('class')
    expect(classroom).toContain(student.seat)
    expect(student.group.position.x).toBeCloseTo(student.seat[0])
    expect(student.group.position.z).toBeCloseTo(student.seat[1])
  }

  for (let i = 0; i < classroom.length; i += 4)
    expect(classroom.slice(i, i + 4).some((seat) => seated.has(seat))).toBe(
      true,
    )
})

it('窄翼普通教室放不下七组桌椅时，保留阶梯座位', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const ring: Coordinate[] = [
    [0, 0],
    [9, 0],
    [9, 8],
    [0, 8],
    [0, 0],
  ]

  const room = roomInterior(
    roomBuilding(ring),
    'class',
    null,
    'group-classroom',
  )

  expect(room.furniture.getObjectByName('tiered-seating')).toBeDefined()
  expect(room.furniture.getObjectByName('group-displays')).toBeUndefined()
  expect(room.teachingRoom).toBeFalsy()
})

it('滨湖餐厅的便利店只出现一次，货架和收银区内没有餐桌座位', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { Box3 } = await import('three')
  const { place } = visitFixture({ name: '滨湖餐厅' })
  const building = makeBuilding(place, () => 0)

  openSection(building, true)

  const { floors, seats } = requiredFixture(building.section)
  const shop = requiredFixture(floors[0].getObjectByName('convenience-store'))

  expect(shop).toBeDefined()
  expect(
    floors.slice(1).some((f) => f.getObjectByName('convenience-store')),
  ).toBe(false)

  const food = new Box3().setFromObject(shop)

  expect(seats.length).toBeGreaterThan(4)
  for (const [x, y] of seats) {
    expect(
      x < food.min.x || x > food.max.x || y < food.min.z || y > food.max.z,
    ).toBe(true)
  }

  expect(floors.every((f) => f.getObjectByName('dining-tables'))).toBe(true)
})

it('同装束的餐厅档口工作人员复用几何，独立操作各自的手臂', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { teacherOutfits } =
    await import('@/components/cqupt-campus/models/actor-model')

  const { place } = visitFixture({ name: '滨湖餐厅' })
  const building = makeBuilding(place, () => 0)

  openSection(building, true)

  const staff = building.section!.visitors.filter((guest) => guest.counter)

  expect(staff.length).toBeGreaterThan(teacherOutfits)

  const first = requiredFixture(staff[0].group.getObjectByName('armL'))

  const another = requiredFixture(
    staff[teacherOutfits].group.getObjectByName('armL'),
  )

  expect(
    meshOf(first.children[0]).geometry === meshOf(another.children[0]).geometry,
  ).toBe(true)
  expect(first).not.toBe(another)
  first.rotation.z = 0.8
  expect(another.rotation.z).not.toBe(first.rotation.z)
})

it('食堂扩大就餐区时，供餐窗口集中在边缘，取餐排队区不被座椅占用', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const { Box3 } = await import('three')

  const ring: Coordinate[] = [
    [0, 0],
    [40, 0],
    [40, 25],
    [0, 25],
    [0, 0],
  ]

  const hall = roomInterior(roomBuilding(ring), 'lunch', null, undefined)

  const counter = new Box3().setFromObject(
    requiredFixture(hall.furniture.getObjectByName('serving-counter')),
  )

  expect(counter.max.z - counter.min.z).toBeLessThan(4)
  expect(hall.seats.every((s) => s[1] > counter.max.z + 1.3)).toBe(true)
})

it('四人寝从门口到床梯留出通行宽度，四个书桌位分在通道两旁', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const { Raycaster, Vector3 } = await import('three')

  const ring: Coordinate[] = [
    [0, 0],
    [6.4, 0],
    [6.4, 6],
    [0, 6],
    [0, 0],
  ]

  const room = roomInterior(roomBuilding(ring), 'dorm', null, undefined)
  const desks = requiredFixture(room.furniture.getObjectByName('study-desks'))

  desks.updateMatrixWorld()

  const aisle = room.seats.reduce((sum, seat) => sum + seat[0], 0) / 4

  for (const offset of [-0.36, 0, 0.36]) {
    const ray = new Raycaster(
      new Vector3(aisle + offset, 0.76, 5.05),
      new Vector3(0, 0, -1),
      0,
      3.3,
    )

    const surfaces = desks.children.filter(
      (mesh) => mesh instanceof Mesh && !(mesh instanceof LineSegments2),
    )

    expect(ray.intersectObjects(surfaces)).toHaveLength(0)
  }

  expect(
    room.seats.map((seat) => Math.round(Math.cos(seat[2]))).sort(),
  ).toEqual([-1, -1, 1, 1])
})

it('住宿人员各自对应房内的真实床面，宿舍同一张上下床有两个高度', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const { Raycaster, Vector3 } = await import('three')

  const ring: Coordinate[] = [
    [0, 0],
    [6.4, 0],
    [6.4, 6],
    [0, 6],
    [0, 0],
  ]

  for (const kind of ['dorm', 'home', 'hotel']) {
    const room = roomInterior(roomBuilding(ring), kind, null, undefined)

    const frames = requiredFixture(
      room.furniture.getObjectByName(kind === 'dorm' ? 'bunks' : 'beds'),
    )

    frames.updateMatrixWorld()

    const berths = room.seats.map((s) => requiredFixture(room.beds.get(s)))

    expect(new Set(berths.map((b) => b.foot.join(','))).size).toBe(
      room.seats.length,
    )
    for (const bed of berths) {
      const [x, y, z] = bed.foot

      const ray = new Raycaster(
        new Vector3(x, z + 0.09, y),
        new Vector3(0, -1, 0),
        0,
        0.14,
      )

      const hit = ray.intersectObjects(
        frames.children.filter(
          (m) => m instanceof Mesh && !(m instanceof LineSegments2),
        ),
      )[0]

      expect(hit?.point.y).toBeCloseTo(z, 4)
    }

    if (kind === 'dorm')
      expect(new Set(berths.map((b) => b.foot[2])).size).toBe(2)
  }
})

it('明志苑二舍和三舍的样例寝室各有六个书桌位和六张独立床面', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const { Raycaster, Vector3 } = await import('three')

  const ring: Coordinate[] = [
    [0, 0],
    [8, 0],
    [8, 7.4],
    [0, 7.4],
    [0, 0],
  ]

  for (const name of ['明志苑2舍', '明志苑3舍']) {
    const room = roomInterior(roomBuilding(ring, name), 'dorm', null, undefined)

    const beds = [...room.beds.values()]

    expect(room.seats).toHaveLength(6)
    expect(new Set(beds.map((bed) => bed.foot.join(','))).size).toBe(6)

    const frames = requiredFixture(room.furniture.getObjectByName('bunks'))

    frames.updateMatrixWorld()

    for (const bed of beds) {
      const [x, y, z] = bed.foot

      const ray = new Raycaster(
        new Vector3(x, z + 0.09, y),
        new Vector3(0, -1, 0),
        0,
        0.14,
      )

      const hit = ray.intersectObjects(
        frames.children.filter(
          (o) => o instanceof Mesh && !(o instanceof LineSegments2),
        ),
      )[0]

      expect(hit?.point.y).toBeCloseTo(z, 4)
    }
  }
})

it('明志苑一舍同一排房间容纳三、四、六人，每个书桌位沿过道可走到对应床边', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const { Raycaster, Vector3 } = await import('three')

  const ring: Coordinate[] = [
    [0, 0],
    [22, 0],
    [22, 7.4],
    [0, 7.4],
    [0, 0],
  ]

  const room = roomInterior(
    roomBuilding(ring, '明志苑1舍'),
    'dorm',
    null,
    undefined,
  )

  const rooms = [0, 0, 0]
  const obstacles: Object3D[] = []

  room.furniture.updateMatrixWorld(true)
  room.furniture.traverse((o) => {
    if (o instanceof Mesh && !(o instanceof LineSegments2)) obstacles.push(o)
  })

  for (const [seat, bed] of room.beds) {
    rooms[Math.floor(seat[0] / 7)]++

    const route = [seat, ...bed.approach]

    for (const [i, b] of route.slice(1).entries()) {
      const a = route[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1]

      const length = Math.hypot(dx, dy)

      if (length < 0.01) continue

      const direction = new Vector3(dx / length, 0, dy / length)

      for (const side of [-0.18, 0, 0.18]) {
        const ray = new Raycaster(
          new Vector3(
            a[0] - side * direction.z,
            0.75,
            a[1] + side * direction.x,
          ),
          direction,
          0,
          length,
        )

        expect(ray.intersectObjects(obstacles)).toHaveLength(0)
      }
    }
  }

  expect(rooms).toEqual([3, 4, 6])
})

it('寝室里的同一个学生从书桌走到床位，夜间躺下，清晨沿过道返回', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ name: '宁静苑4舍', use: 'dormitory' })
  const b = makeBuilding(place, () => 0)

  openSection(b, true)

  const resident = b.section!.visitors[0]

  expect(resident.bed).toBeDefined()

  const { positionOccupant } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const bed = requiredFixture(resident.bed)
  const once = (hour: number) => positionOccupant(resident, b, 0, hour)
  const pos = () => resident.group.position.clone()

  const day = once(15),
    desk = pos()

  const night = once(1),
    pillow = pos()

  expect(day.activity).toBe('dorm')
  expect(day.route).toBeNull()
  expect(night.route).toBeNull()
  expect(night).toMatchObject({ activity: 'sleeping', hidden: false, speed: 0 })
  expect(resident.group.rotation.z).toBeCloseTo(Math.PI / 2)
  expect(pillow.y).toBeCloseTo(b.base + bed.foot[2] + 0.12)
  expect([pillow.x, pillow.z]).toEqual(bed.foot.slice(0, 2))
  expect(pillow.distanceTo(desk)).toBeGreaterThan(0.8)
  for (const [from, to, action] of [
    [21, 24, 'bedtime'],
    [5.5, 8, 'waking'],
  ] as const) {
    once(from)

    const rotation = resident.group.quaternion.clone()

    let previous = pos(),
      moving = false

    for (let h = from + 1 / 600; h <= to; h += 1 / 600) {
      const p = once(h)

      if (p.activity === action && p.speed > 0) {
        if (!moving) {
          expect(p.route).toBeTruthy()
          expect(p.returning).toBe(action === 'waking')

          const route: SceneRoute = requiredFixture(p.route)
          const distance = requiredFixture(p.distance)
          const at = route.at(distance)

          expect([at.x, at.y]).toEqual([p.x, p.y])

          const end = route.at(p.returning ? 0 : route.length)

          const target = requiredFixture(
            p.returning ? resident.seat : bed.approach.at(-1),
          )

          expect(end.x).toBeCloseTo(target[0])
          expect(end.y).toBeCloseTo(target[1])
          expect(requiredFixture(route.heightAt)(distance)).toBe(0)
        }

        moving = true
      }

      expect(pos().distanceTo(previous)).toBeLessThan(0.07)
      expect(rotation.angleTo(resident.group.quaternion)).toBeLessThan(0.32)
      rotation.copy(resident.group.quaternion)
      previous = pos()
    }

    expect(moving).toBe(true)
  }

  once(12)
  expect(pos().distanceTo(desk)).toBe(0)
  expect(resident.group.rotation.z).toBe(0)
})

it.each(['shuttle', 'van'] as const)(
  '%s 末班路段从地图驶出时只画剩余虚线，出口没有站点圆环',
  async (kind) => {
    const { selectedRoute } =
      await import('@/components/cqupt-campus/renderer/selected-route')

    const { routeGeometry } =
      await import('@/pages/post/components/factory-yard/vendor/yard/kernel/selection')

    const path = new Path(
      [
        [0, 0],
        [10, 0],
        [10, 24],
      ],
      1,
    )

    const route = selectedRoute(path, () => 0, kind)
    const stop = route.update({ distance: 3, terminal: true }, 0)

    expect(stop).toBeNull()

    const native = requiredFixture(
      routeGeometry({ path, s: 3 + (kind === 'shuttle' ? 5.7 : 2.6) }, false),
    ).points

    const start = route.line.geometry.getAttribute('instanceStart')

    if (!(start instanceof InterleavedBufferAttribute))
      throw new Error('Expected interleaved segment positions')

    expect(Array.from(start.data.array)).toEqual(
      Array.from(new Float32Array(native)),
    )
  },
)

it('学生往返都用步行终点圈，圈心随当前行程换端', async () => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const path = { length: 24, at: (d: number) => ({ x: d, y: 0, h: 0 }) }
  const route = selectedRoute(path, () => 0, 'student')

  for (const [distance, returning, end] of [
    [2, false, 24],
    [23, true, 0],
  ] as const) {
    expect(
      route.update({ distance, returning }, returning ? 0.05 : 0),
    ).toBeNull()

    const ring = route.line.geometry.getAttribute('instanceStart')

    expect(ring.getX(route.line.geometry.instanceCount - 32)).toBeCloseTo(
      end + 1.1,
    )
  }

  route.dispose()
})

it('夜里同一扇宿舍窗保持稳定，隔天可能换成另一扇', async () => {
  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ use: 'dormitory', name: '宁静苑4舍' })

  const b = makeBuilding(place, () => 0),
    night = facadeLights(b)

  const mesh = meshOf(
    b.shell.children.find((m) => m.userData.fill === 'window'),
  )

  const firstPane = () =>
    requiredFixture(mesh.geometry.index).array[mesh.geometry.groups[0].start]

  const seen = new Set()

  for (let day = 0; day < 20; day++) {
    night(1, day)
    if (!mesh.geometry.groups[0].count) continue

    const pane = firstPane()

    night(1.25, day)
    expect(firstPane()).toBe(pane)
    seen.add(pane)
  }

  expect(seen.size).toBeGreaterThan(1)
})

it('宿舍的亮窗随同层书桌作息逐间变化，清晨五点四十五仍是夜间状态', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { positionOccupant } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const { place } = visitFixture({ name: '宁静苑4舍', use: 'dormitory' })
  const b = makeBuilding(place, () => 0)
  const lights = facadeLights(b)

  const mesh = meshOf(
    b.shell.children.find((m) => m.userData.fill === 'window'),
  )

  const { groups, index, attributes } = mesh.geometry
  const pos = attributes.position

  const desks = Array.from({ length: pos.count / 6 }, (_, i) => {
    const a = i * 6,
      c = a + 2

    return {
      x: (pos.getX(a) + pos.getX(c)) / 2,
      y: (pos.getZ(a) + pos.getZ(c)) / 2,
      floor: 1 + Math.floor((pos.getY(a) - b.base) / 4),
      pane: i,
    }
  })

  function lit(hour: number) {
    lights(hour, 0)

    const panes = new Set()

    for (const { start, count, materialIndex } of groups)
      if (!materialIndex)
        for (let i = start; i < start + count; i += 6)
          panes.add(requiredFixture(index).getX(i) / 6)

    return panes
  }

  const night = lit(2)

  expect(lit(5.75)).toEqual(night)

  const evening = lit(21)

  expect(lit(21.5)).toEqual(evening)
  expect(lit(6.75).size).toBeGreaterThan(night.size)
  expect(lit(6.75).size).toBeLessThan(evening.size)
  openSection(b, true)

  let compared = 0

  for (const guest of b.section!.visitors.filter((g) => g.bed)) {
    const [x, y] = guest.seat

    // A shared bedroom uses one lighting circuit. The geometrically
    // closest pane to a particular chair can belong to the next room.
    const window = b.residence!.atDesk([x, y], guest.floor)!
    const pane = desks[b.residence!.panes.indexOf(window)]

    expect(pane.floor).toBe(guest.floor)
    expect(pane.x).toBeCloseTo(window.x)
    expect(pane.y).toBeCloseTo(window.y)
    if (night.has(pane.pane)) continue

    compared++
    for (const hour of [5.75, 6.5, 6.75, 7.25, 22.5, 22.75, 23, 23.5]) {
      const visible = lit(hour).has(pane.pane)
      const atDesk = positionOccupant(guest, b, 0, hour).activity === 'dorm'

      expect(visible).toBe(atDesk)
      expect(
        positionOccupant(guest, b, 0, hour + 4.99 / 60).activity === 'dorm',
      ).toBe(visible)
    }
  }

  expect(compared).toBeGreaterThan(0)
})

it('从广场看数字图书馆幕墙，晚间阅览时有透光窗格，闭馆后同一块玻璃熄灯', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { FILL } =
    await import('@/pages/post/components/factory-yard/vendor/yard/theme')

  const { Raycaster, Vector3 } = await import('three')
  const { place } = visitFixture({ name: '数字图书馆' })
  const b = makeBuilding(place, () => 0)
  const lights = facadeLights(b)
  const front = requiredFixture(b.shell.getObjectByName('library-front'))

  front.updateWorldMatrix(true, true)

  const glass = front.children.filter(
    (o): o is Mesh => o instanceof Mesh && !!o.userData.fill,
  )

  function bright(hour: number) {
    lights(hour, 0)

    let count = 0

    for (let x = 45; x < 68; x += 1)
      for (let y = b.base + 0.8; y < b.roof; y += 0.75) {
        const ray = new Raycaster(new Vector3(x, y, 25), new Vector3(0, 0, -1))
        const hit = ray.intersectObjects<Mesh>(glass)[0]

        if (
          hit?.face &&
          Array.isArray(hit.object.material) &&
          hit.object.material[hit.face.materialIndex] === FILL.window
        )
          count++
      }

    return count
  }

  expect(bright(20)).toBeGreaterThan(0)
  expect(bright(22)).toBe(0)
})

it.each(['shuttle', 'van'] as const)(
  '%s 在中途停靠时保留剩余车道，圆环指向车辆当前的服务点',
  async (kind) => {
    const { throughService } =
      await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

    const { selectedRoute } =
      await import('@/components/cqupt-campus/renderer/selected-route')

    const road = {
      length: 100,
      closed: false,
      at: (x: number) => ({ x, y: 0, h: 0 }),
    }

    const service = throughService(road, road, 1, 5),
      pose = service(24)

    const route = selectedRoute(requiredFixture(pose.route), () => 0, kind)

    const stop = route.update(
      { ...pose, activity: kind === 'van' ? 'loading' : 'boarding' },
      24,
    )

    expect(stop).toEqual([kind === 'shuttle' ? 23 + 5.7 : 67 + 2.6, 0])

    const pos = route.line.geometry.attributes.instanceStart

    expect(pos.getX(0)).toBeCloseTo(23 + (kind === 'shuttle' ? 5.7 : 2.6))
    expect(pos.getX(route.line.geometry.instanceCount - 33)).toBeGreaterThan(98)
  },
)

it.each([
  ['car', 2.1],
  ['cycle', 0.9],
])('%s 的路线从车头或前轮起笔，沿路通向出口', async (kind, nose) => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const road = { length: 60, at: (x: number) => ({ x, y: 0, h: 0 }) }
  const route = selectedRoute(road, () => 0, kind)

  route.update({ x: 10, y: 0, distance: 10, speed: 4 }, 0)
  expect(route.line.geometry.attributes.instanceStart.getX(0)).toBeCloseTo(
    10 + nose,
  )
})

it.each(['shuttle', 'van', 'car', 'cycle'] as const)(
  '%s 转弯时从画面里的车头起笔，虚线沿剩余车道到达原来的站点或出口',
  async (kind) => {
    const { selectedRoute } =
      await import('@/components/cqupt-campus/renderer/selected-route')

    const { frontOffset } =
      await import('@/components/cqupt-campus/models/actor-model')

    const lane = new Path(
      [
        [0, 0],
        [15, 0],
        [15, 48],
      ],
      3,
    )

    const centre = 14.5
    const pose = lane.at(centre)

    const front = {
      x: pose.x + Math.cos(pose.h) * frontOffset[kind],
      z: pose.y + Math.sin(pose.h) * frontOffset[kind],
    }

    const service = kind === 'shuttle' || kind === 'van'
    const target = lane.at(38)
    const route = selectedRoute(lane, () => 0, kind)

    const stop = route.update(
      { ...pose, roadAlong: centre, road: lane, nextStopAlong: 38 },
      0,
      front,
    )

    const starts = route.line.geometry.attributes.instanceStart
    const ends = route.line.geometry.attributes.instanceEnd

    expect(starts.getX(0)).toBeCloseTo(front.x, 5)
    expect(starts.getZ(0)).toBeCloseTo(front.z, 5)
    expect(
      Math.hypot(ends.getX(0) - front.x, ends.getZ(0) - front.z),
    ).toBeCloseTo(0.8)
    expect(
      starts.getX(route.line.geometry.instanceCount - (service ? 33 : 1)),
    ).toBeCloseTo(15)
    expect(stop).toEqual(
      service ? [target.x, target.y + frontOffset[kind]] : null,
    )
  },
)

it.each(['shuttle', 'van'] as const)(
  '%s 进站圆环对准坡弯上停稳后的实际车头，往返两侧分别定位',
  async (kind) => {
    const { Group, Vector3 } = await import('three')

    const { frontOffset, placeRoadVehicle } =
      await import('@/components/cqupt-campus/models/actor-model')

    const { throughService } =
      await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

    const { selectedRoute } =
      await import('@/components/cqupt-campus/renderer/selected-route')

    const lane = (direction: number) => ({
      length: 100,
      at(d: number) {
        const a = (direction > 0 ? d : 100 - d) / 22

        return {
          x: 22 * Math.sin(a),
          y: (1 - Math.cos(a)) * 22 + (direction < 0 ? 3 : 0),
          h: a + (direction < 0 ? Math.PI : 0),
        }
      },
    })

    const ground = (x: number, y: number) => x * 0.25 + y * 0.18
    const trip = throughService(lane(1), lane(-1), 1, 5)

    const arrivals = []
    let previous = trip(0)

    for (let tick = 1; tick <= 2400; tick++) {
      const pose = trip(tick / 10)

      if (pose.atStopNumber === 1 && !previous.waiting)
        arrivals.push([previous, pose])

      previous = pose
    }

    expect(arrivals.map(([, pose]) => pose.inbound)).toEqual([false, true])

    for (const [approach, arrived] of arrivals) {
      expect(approach.waiting).toBe(false)
      expect(arrived.waiting).toBe(true)

      const body = new Group()

      placeRoadVehicle(
        body,
        arrived,
        ground,
        kind === 'shuttle' ? 3.7 : 1.7,
        kind === 'shuttle' ? 1.2 : 0.9,
      )

      const front = body.localToWorld(new Vector3(frontOffset[kind], 0, 0))
      const route = selectedRoute(requiredFixture(approach.route), ground, kind)
      const marker = requiredFixture(route.update(approach, 0))

      expect(marker[0]).toBeCloseTo(front.x, 5)
      expect(marker[1]).toBeCloseTo(front.z, 5)

      const rings = route.line.geometry.attributes.instanceStart
      const first = route.line.geometry.instanceCount - 32

      const ringCentre = (axis: 'getX' | 'getZ') =>
        Array.from({ length: 32 }, (_, i) => rings[axis](first + i)).reduce(
          (a, b) => a + b,
          0,
        ) / 32

      expect(ringCentre('getX')).toBeCloseTo(front.x, 4)
      expect(ringCentre('getZ')).toBeCloseTo(front.z, 4)
      route.dispose()
    }
  },
)

it('步行到终点且没有待走路段时收起引导线和圆环', async () => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const walk = { length: 20, at: (x: number) => ({ x, y: 0, h: 0 }) }
  const route = selectedRoute(walk, () => 0, 'student')

  route.update({ distance: 18, x: 18, y: 0 }, 0)
  expect(route.line.visible).toBe(true)

  const marker = route.update({ distance: 20, x: 20, y: 0 }, 1)

  expect(route.line.visible).toBe(false)
  expect(marker).toBeNull()
})

it.each(['shuttle', 'van', 'car', 'cycle', 'student', 'ball'])(
  '%s 的悬停标签和选中标签都位于模型包围盒顶部的中心',
  async (kind) => {
    const { selectionOutline } =
      await import('@/components/cqupt-campus/renderer/selection-outline')

    const { topCenter } =
      await import('@/pages/post/components/factory-yard/vendor/yard/kernel/selection')

    const { buildCampusActor } =
      await import('@/components/cqupt-campus/models/actor-model')

    const { Vector3, Box3 } = await import('three')
    const group = buildCampusActor(kind)

    group.rotation.set(0.05, 0.83, 0.08)
    group.position.set(17, 3, 41)

    const item = mobileItem(group, kind)
    const reticle = selectionOutline(() => 0)
    const extent = new Box3().setFromObject(group)
    const trueAnchor = extent.getCenter(new Vector3())

    trueAnchor.y = extent.max.y
    expect(
      topCenter(reticle.boundsOf(item)).distanceTo(trueAnchor),
    ).toBeLessThan(1e-7)
    expect(
      topCenter(requiredFixture(reticle.update(item))).distanceTo(trueAnchor),
    ).toBeLessThan(1e-7)
  },
)

it('超市楼上的食堂先亮窗，一楼商店随后开始营业准备', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { place } = visitFixture({
    name: '莘莘美食城',
    use: 'canteen',
    groundFloorUse: 'shop',
  })

  const b = makeBuilding(place, () => 0)
  const update = facadeLights(b)

  const mesh = meshOf(
    b.shell.children.find((m) => m.userData.fill === 'window'),
  )

  function floors(hour: number) {
    update(hour, 0)

    const { groups, index, attributes } = mesh.geometry
    const lit = new Set()

    for (const { start, count, materialIndex } of groups) {
      if (materialIndex) continue

      for (let i = start; i < start + count; i += 6)
        lit.add(
          1 +
            Math.floor(
              (attributes.position.getY(requiredFixture(index).getX(i)) -
                b.base) /
                4,
            ),
        )
    }

    return lit
  }

  const kitchen = floors(6 + 40 / 60)

  expect(kitchen.size).toBeGreaterThan(0)
  expect(kitchen.has(1)).toBe(false)
  expect(floors(6 + 55 / 60).has(1)).toBe(true)
})

it('末节晚课只点亮仍在使用楼层的实际窗格，清场后整栋熄灯', async () => {
  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ name: '第九教学楼', levels: 6, height: 24 })
  const b = makeBuilding(place, () => 0)
  const night = facadeLights(b)

  const litFloors = (hour: number) => {
    night(hour, 0)

    const floors = new Set<number>()

    b.shell.traverse((mesh) => {
      if (!(mesh instanceof Mesh) || mesh.userData.fill !== 'window') return

      const { groups, attributes, index } = mesh.geometry

      for (const { materialIndex, start, count } of groups) {
        if (materialIndex !== 0) continue

        for (let i = start; i < start + count; i += 6) {
          const y = attributes.position.getY(index.getX(i))

          floors.add(
            1 + Math.floor(((y - b.base) * b.levels) / (b.roof - b.base)),
          )
        }
      }
    })

    return [...floors].sort()
  }

  expect(litFloors(22)).toEqual([1])
  expect(litFloors(22.6)).toEqual([1])
  expect(litFloors(22.75)).toEqual([])
  expect(litFloors(20)).toEqual(expect.arrayContaining([1, 2]))
  expect(litFloors(20).some((floor) => floor > 2)).toBe(true)
})

it.each([
  ['shuttle', 1.2],
  ['van', 0.9],
  ['car', 0.9],
  ['cycle', 0],
] as const)(
  '%s 在坡路上前后轮贴地，引导线从随车倾斜的前端起画',
  async (kind, track) => {
    const { Group, Vector3 } = await import('three')

    const { placeRoadVehicle, halfAxleByKind, frontOffset } =
      await import('@/components/cqupt-campus/models/actor-model')

    const { selectedRoute } =
      await import('@/components/cqupt-campus/renderer/selected-route')

    const slope = (x: number, y: number) => 3 + x * 0.42 + y * 0.1
    const path = { length: 50, at: (d: number) => ({ x: d, y: 0, h: 0 }) }
    const pose = { ...path.at(10), distance: 10, terminal: true }
    const body = new Group()
    const scale = kind === 'cycle' ? 1.07 : 1

    body.scale.setScalar(scale)

    const axle = halfAxleByKind[kind]

    placeRoadVehicle(body, pose, slope, axle * scale, track)
    for (const sign of [-1, 1]) {
      const p = body.localToWorld(new Vector3(sign * axle, 0, 0))

      expect(p.y).toBeCloseTo(slope(p.x, p.z), 4)
    }

    const front = body.localToWorld(new Vector3(frontOffset[kind], 0, 0))
    const route = selectedRoute(path, slope, kind, scale)

    expect(route.update(pose, 0, front)).toBeNull()

    const stroke = route.line.geometry.attributes.instanceStart

    expect(stroke.getX(0)).toBeCloseTo(front.x, 4)
    expect(stroke.getY(0)).toBeCloseTo(slope(front.x, front.z) + 0.24, 4)
    route.dispose()
  },
)

it.each([
  ['student', 0],
  ['shuttle', 5.7],
  ['van', 2.6],
  ['car', 2.1],
  ['cycle', 0.9],
])('%s 到达开放路线尽头的当帧收起最后一段虚线', async (kind, reach) => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const path = { length: 30, at: (x: number) => ({ x, y: 0, h: 0 }) }
  const route = selectedRoute(path, () => 0, kind)

  for (const returning of [false, true]) {
    const pose = (d: number) => ({
      distance: returning ? d : path.length - d,
      returning,
      terminal: true,
    })

    route.update(pose(reach + 0.2), returning ? 1 : 0)
    expect(route.line.visible).toBe(true)
    expect(route.update(pose(reach), returning ? 1.05 : 0.05)).toBeNull()
    expect(route.line.visible).toBe(false)
  }

  route.dispose()
})

it.each([
  ['宁静苑4舍', 'dormitory', true, true],
  ['第四教学楼', 'university', true, false],
  ['数字图书馆', 'library', true, false],
  ['工程实验楼', 'university', true, false],
  ['行政楼', 'university', true, false],
  ['滨湖餐厅', 'canteen', false, false],
])(
  '%s 剖面按用途摆放公共饮水和洗烘设备，设备前留有通道',
  async (name, use, water, laundry) => {
    const { Box3, Raycaster, Vector3 } = await import('three')

    const { makeBuilding, openSection } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const { place, student } = visitFixture({ name, use })
    const b = makeBuilding(place, () => 0, student?.visit)

    openSection(b, true)

    const [ground, upper] = b.section!.floors

    for (const [key, expected] of [
      ['drinking-water', water],
      ['washer', laundry],
      ['dryer', laundry],
    ] as const) {
      const part = ground.getObjectByName(key)

      expect(Boolean(part), key).toBe(expected)
      expect(upper.getObjectByName(key)).toBeUndefined()
      if (!part) continue

      const bounds = new Box3().setFromObject(part)

      expect(bounds.min.y).toBeCloseTo(b.base, 3)

      const center = bounds.getCenter(new Vector3())
      // The longest side of this fixture runs north–south; equipment faces
      // west after rotation. A standing user has room to open a washer door.
      const furniture = requiredFixture(ground.getObjectByName('inside'))

      const ray = new Raycaster(
        new Vector3(bounds.min.x - 0.04, b.base + 0.67, center.z),
        new Vector3(-1, 0, 0),
        0,
        0.85,
      )

      const hits = ray
        .intersectObject(furniture, true)
        .filter(
          (h) =>
            h.object instanceof Mesh && !(h.object instanceof LineSegments2),
        )

      expect(hits, key).toHaveLength(0)
    }

    if (laundry) {
      expect(ground.getObjectByName('bunks')).toBeDefined()

      const bounds = (key: string) =>
        new Box3().setFromObject(requiredFixture(ground.getObjectByName(key)))

      expect(bounds('washer').intersectsBox(bounds('dryer'))).toBe(false)
      expect(
        bounds('washer').distanceToPoint(
          bounds('drinking-water').getCenter(new Vector3()),
        ),
      ).toBeGreaterThan(1)
    }
  },
)

it('从上方分别点中两块水平水面，中间和外圈点中高于水面的池岸', async () => {
  const { readFileSync } = await import('node:fs')
  const { Raycaster, Vector3 } = await import('three')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { courtAxes } =
    await import('@/components/cqupt-campus/world/sports/court')

  const { swimmingPools } =
    await import('@/components/cqupt-campus/world/campus-scenery')

  const model = makeCampus(
    JSON.parse(
      readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
    ),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  )

  const field = requiredFixture(model.fields.find((p) => p.use === 'swimming'))
  const { group } = swimmingPools(field, model.elevation)
  const { point } = courtAxes(field.frame)

  group.updateMatrixWorld(true)

  const ray = new Raycaster()

  function hit(u: number, v: number) {
    const [x, z] = point(u, v)

    ray.set(new Vector3(x, 1000, z), new Vector3(0, -1, 0))

    return ray
      .intersectObject(group, true)
      .find(({ object }) => object.userData.fill)
  }

  const water = requiredFixture(hit(0.34, 0.27))

  expect(water.object.userData.fill).toBe('sea')
  for (const v of [0.27, 0.73])
    for (const u of [0.12, 0.34, 0.63]) {
      const p = requiredFixture(hit(u, v))

      expect(p.object.userData.fill).toBe('sea')
      expect(p.point.y).toBeCloseTo(water.point.y, 5)
    }

  for (const v of [-0.045, 0.5, 0.98]) {
    const p = requiredFixture(hit(0.34, v))

    expect(p.object.userData.fill).toBe('deck')
    expect(p.point.y).toBeGreaterThan(water.point.y)
  }

  expect(hit(0.92, 0.85)).toBeUndefined()
})

it('经管楼的五楼会议室、六楼阅览室分别与本层办公室共存', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const source = JSON.parse(
    readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
  )

  const terrain = readFileSync(
    'src/components/cqupt-campus/data/terrain.csv',
    'utf8',
  )

  const campus = makeCampus(source, terrain)

  const hall = makeBuilding(
    requiredFixture(campus.buildings.find((p) => p.name === '经济管理学院')),
    campus.elevation,
  )

  openSection(hall, true)
  for (const [i, floor] of hall.section!.floors.entries()) {
    expect(Boolean(floor.getObjectByName('meeting-table'))).toBe(i === 4)
    expect(Boolean(floor.getObjectByName('reading-desks'))).toBe(i === 5)
    expect(Boolean(floor.getObjectByName('shelves'))).toBe(i === 5)
    expect(floor.getObjectByName('office-desks')).toBeDefined()
  }
})

it('球门立在两端球门线上，净宽 7.32 米、净高 2.44 米，球网向场外展开', async () => {
  const { footballGoals } =
    await import('@/components/cqupt-campus/world/campus-scenery')

  const { stadiumLayout } =
    await import('@/components/cqupt-campus/world/sports/athletics')

  const { Box3 } = await import('three')

  const field = fieldFixture('太极运动场', [
    [0, 0],
    [184, 0],
    [184, 140],
    [0, 140],
  ])

  const { point, halfLength } = stadiumLayout(field)
  const goals = footballGoals(field, () => 25)

  goals.updateMatrixWorld(true)
  expect(goals.children).toHaveLength(2)
  for (const [i, goal] of goals.children.entries()) {
    const side = i ? 1 : -1
    const [x, y] = point(side * halfLength, 0)

    const frame = new Box3().setFromObject(
      requiredFixture(goal.getObjectByName('posts')),
    )

    const net = new Box3().setFromObject(
      requiredFixture(goal.getObjectByName('net')),
    )

    expect((frame.max.x + frame.min.x) / 2).toBeCloseTo(x)
    expect(frame.min.y).toBeCloseTo(25)
    expect(frame.max.y - 0.12).toBeCloseTo(25 + 2.44)
    expect(frame.max.z - frame.min.z - 0.24).toBeCloseTo(7.32)
    expect((net.min.z + net.max.z) / 2).toBeCloseTo(y)
    expect(side * ((net.max.x + net.min.x) / 2 - x)).toBeGreaterThan(0.5)
  }
})

it('崇文门中央可以步行穿过雨棚，两座高柱高出横廊，临街面保留校名', async () => {
  const { Box3, Raycaster, Vector3 } = await import('three')

  const { chongwenGate } =
    await import('@/components/cqupt-campus/world/landmarks/chongwen-gate')

  const labels: string[] = []

  configureModels(labels)
  try {
    const place: CampusMonument = {
      id: 'gate',
      kind: 'monument',
      name: '崇文门',
      center: [50, 12],
    }

    const ground = (x: number, y: number) => 15 + 0.075 * (y - 12)
    const gate = chongwenGate(place, ground, ([x, y], h) => [x, y - h])

    gate.group.updateMatrixWorld(true)
    expect(gate.group.getObjectByName('visitor-window')).toBeDefined()
    expect(gate.group.getObjectByName('parcel-ledge')).toBeDefined()

    const surfaces: Object3D[] = []

    gate.group.traverse((node) => {
      if (node instanceof Mesh && !(node instanceof LineSegments2))
        surfaces.push(node)
    })

    function hit(a: [number, number, number], b: [number, number, number]) {
      const from = gate.group.localToWorld(new Vector3(...a))
      const to = gate.group.localToWorld(new Vector3(...b))
      const direction = to.clone().sub(from)

      return new Raycaster(
        from,
        direction.clone().normalize(),
        0,
        direction.length(),
      ).intersectObjects(surfaces)
    }

    // Heights are measured from the pavement where each person stands.
    const pavement = (x: number, z: number) => {
      const pt = gate.group.localToWorld(new Vector3(x, 0, z))

      return ground(pt.x, pt.z) - gate.base
    }

    for (const [x, z, inside] of [
      [6.8, 0.42, -1.05],
      [8.75, -6.37, -4.45],
    ]) {
      const eyes = pavement(x, z) + 1.62

      expect(hit([x, eyes, z], [x, eyes, inside])).toHaveLength(0)
    }

    for (const [x, z, footZ, name, height] of [
      [6.83, -0.23, 0.42, 'visitor-window', 1.035],
      [8.75, -5.57, -6.37, 'campus-check-in', 1.07],
      [6.94, -5.57, -6.64, 'campus-check-in', 0.865],
    ] as const) {
      const surface = hit([x, 3.2, z], [x, -1, z])[0]

      expect(requiredFixture(surface.object.parent).name).toBe(name)
      expect(
        Math.abs(surface.point.y - gate.base - pavement(x, footZ) - height),
      ).toBeLessThan(0.09)
    }

    expect(labels).toContain('返校登记')
    for (const x of [-2.5, 0, 2.3])
      for (const h of [0.85, 1.7, 2.05])
        expect(hit([x, h, 7], [x, h, -8])).toHaveLength(0)

    expect(hit([0, 1.7, 7], [0, 1.7, -7])).toHaveLength(0)

    const lintel = hit([0, 15, 1], [0, 0, 1])[0]

    expect(lintel.point.y - gate.base).toBeGreaterThan(4)

    const towers = gate.group.getObjectByName('tiled-piers')

    expect(towers!.children).toHaveLength(2)
    for (const pier of towers!.children) {
      const box = new Box3().setFromObject(pier)

      expect(box.max.y - lintel.point.y).toBeGreaterThan(2)

      const centre = box.getCenter(new Vector3())

      expect(box.min.y).toBeLessThanOrEqual(ground(centre.x, centre.z))
    }

    for (const x of [-6.55, 7.6]) {
      const wing = hit([x, 1.8, 7], [x, 1.8, -7])[0]

      expect(wing?.object.userData.fill).toBe('glass')
    }

    expect(labels).toContain('重庆邮电大学')
    expect(gate.box.maxX).toBeGreaterThan(gate.box.minX)
  } finally {
    configureModels()
  }
})
