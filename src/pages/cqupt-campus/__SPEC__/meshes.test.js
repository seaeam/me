// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { visitFixture } from './visit-fixture'
import { configure } from '../../post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

it('校园学生使用小城人物的四肢、坐姿和雨伞模型', async () => {
  const { buildCampusActor } = await import('../actor-model')
  const student = buildCampusActor('student', 3)

  for (const piece of ['legL', 'legR', 'armL', 'armR', 'sitLegs', 'umbrella'])
    expect(student.getObjectByName(piece)?.isGroup, piece).toBe(true)
})

it('打开教学楼时保留院落并展示低墙和课桌，关闭时恢复实体外壳', async () => {
  const { makeBuilding, openSection } = await import('../architecture')

  const place = {
    id: 'test',
    name: '第二教学楼',
    kind: 'building',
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
  expect(b.section.cut.visible).toBe(true)
  expect(b.section.seats.length).toBeGreaterThan(0)
  expect(
    b.section.seats.every(([x, y]) => Math.abs(x) > 4 || Math.abs(y) > 3),
  ).toBe(true)
  openSection(b, false)
  expect(b.shell.visible).toBe(true)
  expect(b.section.cut.visible).toBe(false)
})

it('校车上坡时车头抬起，两侧轮轴同时贴合有横坡的道路', async () => {
  const { Group, Vector3 } = await import('three')
  const { placeRoadVehicle } = await import('../actor-model')
  const g = new Group()
  const slope = (x, y) => 0.21 * x + 0.06 * y + 80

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

  const { visibleHit } = await import('../picking')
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

  const ids = new Map([
    [wall, '建筑'],
    [parent, '房间'],
    [walker, '行人'],
  ])

  expect(visibleHit(ray, [parent, wall], ids)).toBe('建筑')
  wall.visible = false
  expect(visibleHit(ray, [parent, wall], ids)).toBe('行人')
})

it('六层教学楼默认立体叠放，查看三层时上部移开，展开后增大层间距', async () => {
  const { makeBuilding, openSection, displayFloor } =
    await import('../architecture')

  const place = {
    id: 'nine',
    name: '第九教学楼',
    kind: 'building',
    levels: 6,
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
  expect(b.section.floors).toHaveLength(6)
  expect(b.section.floors.map((f) => f.visible)).toEqual(Array(6).fill(true))
  expect(b.section.floors[5].position.y).toBeCloseTo(16.5)
  displayFloor(b, 3)
  expect(b.section.floors.map((f) => f.visible)).toEqual([
    true,
    true,
    true,
    false,
    false,
    false,
  ])
  displayFloor(b, -1)
  expect(b.section.floors[5].visible).toBe(true)
  expect(b.section.floors[5].position.y).toBeGreaterThan(19.8)
  displayFloor(b, 0)
  expect(b.section.floors[5].position.y).toBeCloseTo(16.5)
})

it.each(['综合服务中心', '滨湖餐厅'])(
  '%s 的公共空间可用小城的长椅或餐桌构件生成座位',
  async (name) => {
    const { makeBuilding, openSection } = await import('../architecture')

    const place = {
      kind: 'building',
      name,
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
    expect(b.section.seats.length).toBeGreaterThan(0)
  },
)

it('数字图书馆正面的双语铭牌、斜顶和挑出墙面的雨棚随外壳一起揭开', async () => {
  const { makeBuilding, openSection } = await import('../architecture')
  const { Box3 } = await import('three')
  const labels = []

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

  const place = {
    name: '数字图书馆',
    kind: 'building',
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

  const front = b.shell.getObjectByName('library-front')
  const box = new Box3().setFromObject(front)

  expect(box.max.y).toBeCloseTo(b.base + place.height)
  expect(box.max.z).toBeGreaterThan(place.box.maxY + 2)
  expect(b.roof).toBeLessThan(box.max.y)

  const vertices = front.children.find((o) => o.userData.fill === 'body')
    .geometry.attributes.position

  expect(
    Array.from({ length: vertices.count }, (_, i) => i).some(
      (i) =>
        vertices.getZ(i) > place.box.maxY + 2 &&
        vertices.getY(i) < b.base - 0.8,
    ),
  ).toBe(true)
  openSection(b, true)
  expect(front.parent.visible).toBe(false)
  expect(b.section.storey * b.levels + b.base).toBeCloseTo(b.roof)
})

it('凹坡上的墙脚跟随地形折线，揭开外壳后底层楼板仍由基座承托', async () => {
  const { makeBuilding, openSection } = await import('../architecture')

  const place = {
    name: '教学楼',
    kind: 'building',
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
  const plinth = b.group.getObjectByName('foundation')

  expect(plinth).toBeDefined()

  const triangles = plinth.children.find((o) => o.userData.fill === 'body')
    .geometry.attributes.position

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
  const { selectedRoute } = await import('../selected-route')

  const { LINE } =
    await import('../../post/components/factory-yard/vendor/yard/theme')

  const path = { length: 16, at: (s) => ({ x: s, y: 0 }) }
  const route = selectedRoute(path, (x) => x * 0.1, 'shuttle')

  for (const returning of [false, true]) {
    const end = returning ? 0 : 16

    expect(route.update({ distance: 8.1, returning })).toEqual([end, 0])

    const line = route.line

    expect(line.isLineSegments2).toBe(true)
    expect(line.material).toBe(LINE.live)

    const { instanceStart: a, instanceEnd: b } = line.geometry.attributes

    expect(a.getX(0)).toBeCloseTo(8.1)
    expect(b.getX(0)).toBeCloseTo(returning ? 7.3 : 8.9)
    for (let i = 0; i < a.count - 32; i++) {
      expect((b.getX(i) - a.getX(i)) * (returning ? -1 : 1)).toBeGreaterThan(0)
      expect(a.getY(i)).toBeCloseTo(a.getX(i) * 0.1 + 0.24)
    }

    for (let i = a.count - 32; i < a.count; i++) {
      expect(Math.hypot(a.getX(i) - end, a.getZ(i))).toBeCloseTo(3.2)
      expect(a.getY(i)).toBeCloseTo(a.getX(i) * 0.1 + 0.24)
    }
  }
})

it('模拟学生穿过的一层门洞在外墙与剖面都畅通，楼上同一位置仍有墙', async () => {
  const { makeBuilding, openSection } = await import('../architecture')
  const { Raycaster, Vector3 } = await import('three')

  const { place, student: actor } = visitFixture()

  const b = makeBuilding(place, () => 0, actor.visit)
  const { door, n } = actor.visit

  const blocked = (group, h) => {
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
  expect(blocked(b.section.floors[0], b.base + 0.65)).toBe(false)
  expect(blocked(b.section.floors[1], b.base + 4.65)).toBe(true)
  expect(b.section.floors[0].getObjectByName('visit-table')).toBeDefined()
})

it('有横坡的示意坡道上，行人脚下和跟随路线所在的高度都贴合面片', async () => {
  const { makeBuilding } = await import('../architecture')
  const { selectedRoute } = await import('../selected-route')
  const { Raycaster, Vector3 } = await import('three')
  const elevation = (x, y) => y * 0.09

  const { place, student: actor } = visitFixture({}, elevation)

  const b = makeBuilding(place, elevation, actor.visit)

  const d = actor.visit.gate - 2.4,
    p = actor.path.at(d)

  const hit = new Raycaster(new Vector3(p.x, 50, p.y), new Vector3(0, -1, 0))
    .intersectObject(b.group.getObjectByName('visit-ramp'), true)
    .find((h) => h.object.userData.fill)

  expect(b.walkHeight(p.x, p.y, d)).toBeCloseTo(hit.point.y, 4)

  const route = selectedRoute(actor.path, b.walkHeight, 'student')

  route.update({ distance: 0 })

  const line = route.line.geometry.attributes.instanceStart
  let count = 0

  for (let i = 0; i < line.count - 32; i++) {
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
  const { makeBuilding, openSection } = await import('../architecture')
  const { Raycaster, Vector3 } = await import('three')
  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)

  const { floors, stairs, storey } = b.section

  expect(stairs).toBeDefined()
  expect(
    floors.slice(0, -1).every((f) => f.getObjectByName('stair-flight')),
  ).toBe(true)
  expect(floors.at(-1).getObjectByName('stair-flight')).toBeUndefined()
  b.group.updateMatrixWorld(true)

  const at = (group, x, y) => {
    const ray = new Raycaster(
      new Vector3(x, b.top + 2, y),
      new Vector3(0, -1, 0),
    )

    return ray
      .intersectObject(group, true)
      .filter((h) => h.object.userData.fill)
      .map((h) => h.point.y)
  }

  const x = stairs.x + 0.5 * stairs.run,
    y = stairs.y + 0.65

  expect(at(floors[0].getObjectByName('storey'), x, y)).toEqual([])
  expect(at(floors[0], x, y).some((h) => Math.abs(h - b.base) < 0.01)).toBe(
    true,
  )
  expect(
    at(floors[1], x, y).some((h) => Math.abs(h - (b.base + storey)) < 0.01),
  ).toBe(false)

  const flight = floors[0].getObjectByName('stair-flight')

  expect(
    Math.max(...at(flight, stairs.x + stairs.run + 0.45, stairs.y + 1.3)),
  ).toBeCloseTo(b.base + storey / 2)
  expect(Math.max(...at(flight, x, y))).toBeLessThan(b.base + storey / 2)
  expect(Math.max(...at(flight, x, stairs.y + 2.15))).toBeGreaterThan(
    b.base + storey / 2,
  )
})

it('同一位楼梯访客经过各层平台再返回，鞋底高度与阶面一致', async () => {
  const { makeBuilding, openSection } = await import('../architecture')
  const { Raycaster, Vector3 } = await import('three')
  const { place } = visitFixture()
  const building = makeBuilding(place, () => 0)

  openSection(building, true)

  const section = building.section

  expect(section.climber).toBeDefined()

  const levels = new Set(),
    actions = new Set()

  building.group.updateMatrixWorld(true)
  for (let t = 0; t < 100; t += 0.23) {
    const p = section.climber.pose(t)

    levels.add(p.floor)
    actions.add(p.activity)

    const hits = new Raycaster(
      new Vector3(p.x, building.base + p.z + 0.03, p.y),
      new Vector3(0, -1, 0),
      0,
      0.06,
    )
      .intersectObject(section.cut, true)
      .filter((h) => h.object.userData.fill)

    expect(hits.length, '足下应有踏步或楼板 t=' + t).toBeGreaterThan(0)
  }

  expect([...levels].sort()).toEqual([1, 2, 3])
  expect(actions).toEqual(new Set(['ascending', 'descending']))
})

it('普通行人从走路到坐下再起身，渲染器每次只看到一种腿', async () => {
  const { buildCampusActor, limbPose } = await import('../actor-model')
  const person = buildCampusActor('student', 0).clone()
  const animate = limbPose(person)

  const legs = () => {
    const names = []

    person.traverseVisible((part) => {
      if (['legL', 'legR', 'sitLegs'].includes(part.name)) names.push(part.name)
    })

    return names
  }

  // Ordinary street walkers have no seated field on their pose.
  animate(1, true, undefined, false)
  expect(legs()).toEqual(['legL', 'legR'])
  expect(person.getObjectByName('legL').rotation.z).toBeCloseTo(Math.sin(1) / 2)
  animate(1, false, true, false)
  expect(legs()).toEqual(['sitLegs'])
  animate(1, false, undefined, false)
  expect(legs()).toEqual(['legL', 'legR'])
})

it('步行终点显示行人大小的圆环，入座后收起线路', async () => {
  const { selectedRoute } = await import('../selected-route')
  const path = { length: 9, at: (s) => ({ x: 0, y: s }) }
  const route = selectedRoute(path, () => 0, 'student')

  expect(route.update({ distance: 1, x: 0.45, y: 1 })).toBeNull()

  const positions = route.line.geometry.attributes.instanceStart

  expect(positions.getX(0)).toBeCloseTo(0.45)
  expect(positions.getZ(0)).toBeCloseTo(1)
  expect(positions.getX(positions.count - 32)).toBeCloseTo(1.1)
  route.update({ distance: 9, seated: true })
  expect(route.line.visible).toBe(false)
})

it('移动选框按模型的世界尺寸留边，室内上层选框随楼层移动', async () => {
  const { Group, Mesh, BoxGeometry } = await import('three')
  const { selectionOutline } = await import('../selection-outline')

  const { LINE } =
    await import('../../post/components/factory-yard/vendor/yard/theme')

  const floor = new Group(),
    group = new Group()

  const box = new Mesh(new BoxGeometry(4, 2, 1))

  box.position.y = 1
  group.add(box)
  floor.add(group)
  floor.position.set(35, 11, 20)

  const reticle = selectionOutline(() => 0)

  const item = {
    place: { mobile: true },
    group,
    pose: {},
    building: {},
    footHeight: 11,
  }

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
  const { buildCampusActor, limbPose } = await import('../actor-model')
  const { Vector3 } = await import('three')
  const g = buildCampusActor('student', 2)

  const arm = g.getObjectByName('armR'),
    cover = g.getObjectByName('umbrella')

  const pose = limbPose(g)

  for (const phase of [0, 1, 3]) {
    pose(phase, true, false, true)

    const hand = g
      .getObjectByName('umbrellaHand')
      .getWorldPosition(new Vector3())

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
  const { setOutline } = await import('../selection-outline')

  const { Part } =
    await import('../../post/components/factory-yard/vendor/yard/kernel/part')

  const { LINE } =
    await import('../../post/components/factory-yard/vendor/yard/theme')

  const build = (name) => new Part().box(0, 0, 0, 1, 1, 1).build(name)

  const room = build('room'),
    guest = build('guest')

  room.add(guest)

  const owner = { group: room },
    person = { group: guest }

  const owners = new Map([
    [room, owner],
    [guest, person],
  ])

  setOutline(owner, owners, true)

  const edge = (group) => group.children.find((m) => m.userData.line === 'line')

  expect(edge(room).material).toBe(LINE.live)
  expect(edge(guest).material).toBe(LINE.line)
  setOutline(owner, owners, false)
  setOutline(person, owners, true)
  expect(edge(room).material).toBe(LINE.line)
  expect(edge(guest).material).toBe(LINE.live)
})
