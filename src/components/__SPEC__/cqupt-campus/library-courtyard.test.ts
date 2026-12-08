// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import {
  contains,
  segmentDistance,
} from '@/components/cqupt-campus/kernel/footprint'

const terrain = readFileSync(
  'src/components/cqupt-campus/data/terrain.csv',
  'utf8',
)

const campus = makeCampus(
  readCampusGeometry('campus'),
  terrain,
  readCampusGeometry('atlas'),
)

const library = campus.buildings.find((p) => p.name === '数字图书馆')!
const visitor = makeTraffic(campus).find((p) => p.visit?.place === library)!

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: 30 * s.length }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

it('读者从东北侧广场走到数字图书馆斜向幕墙，再从雨棚下的门洞进出', async () => {
  const visit = visitor?.visit

  expect(visit).toBeDefined()

  const [, , left, right] = library.rings[0]

  const dx = right[0] - left[0],
    dy = right[1] - left[1]

  const span = Math.hypot(dx, dy)
  const centre = [left[0] + dx * 0.625, left[1] + dy * 0.625]

  expect(
    Math.hypot(visit!.door[0] - centre[0], visit!.door[1] - centre[1]),
  ).toBeLessThan(0.1)

  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const building = makeBuilding(library, campus.elevation, visit)

  building.group.updateMatrixWorld(true)

  const outward = [-dy / span, dx / span]
  const walk = visit!.path.at(visit!.gate)

  expect(Math.hypot(walk.x - centre[0], walk.y - centre[1])).toBeLessThan(0.1)
  expect(building.base - campus.elevation(...visit!.outside)).toBeLessThan(0.6)

  const ray = (along: number, height: number) => {
    const o = new Vector3(
      centre[0] + (along * dx) / span + outward[0],
      height,
      centre[1] + (along * dy) / span + outward[1],
    )

    return new Raycaster(o, new Vector3(-outward[0], 0, -outward[1]), 0, 1.9)
      .intersectObject(building.shell, true)
      .filter((hit) => hit.object instanceof Mesh && hit.object.userData.fill)
  }

  expect(ray(0, building.base + 1.55)).toHaveLength(0)
  expect(ray(3, building.base + 1.55).length).toBeGreaterThan(0)
  expect(ray(0, building.base + 3.1).length).toBeGreaterThan(0)
})

it('从路边走过铺装广场到入口，读者脚下的路面连续且平缓', () => {
  const visit = visitor.visit
  const [kerb, landing] = visit!.approach
  const heights = []

  for (let i = 2; i <= 20; i++) {
    const t = i / 20

    heights.push(
      campus.elevation(
        kerb[0] + t * (landing[0] - kerb[0]),
        kerb[1] + t * (landing[1] - kerb[1]),
      ),
    )
  }

  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.6)
})

it('数字图书馆门前的弧边树池留出两侧铺装和通往雨棚的走道', async () => {
  const { libraryGarden } =
    await import('@/components/cqupt-campus/world/landmarks/library-garden')

  const { group } = libraryGarden(campus.courtyard!, campus.elevation)
  const bed = group.getObjectByName('planting-bed')!
  const lawn = bed.children.find((o) => o.userData.fill === 'grass')!

  assert(lawn instanceof Mesh)

  const vertices = lawn.geometry.getAttribute('position')
  const approach = visitor.visit!.approach

  expect(vertices.count).toBeGreaterThan(30)
  expect(
    group.getObjectByName('courtyard-trees')!.children.length,
  ).toBeGreaterThan(0)

  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getZ(i)

    expect(contains([x, y], campus.courtyard!.rings[0])).toBe(true)
    expect(vertices.getY(i) - campus.elevation(x, y)).toBeGreaterThan(0.08)
    for (let j = 1; j < approach.length; j++)
      expect(
        segmentDistance(x, y, approach[j - 1], approach[j]),
      ).toBeGreaterThan(2)
  }
})

it('入口树池的庭院灯中央灯球高于侧灯，天黑后照到树池外的步道', async () => {
  const { libraryGarden } =
    await import('@/components/cqupt-campus/world/landmarks/library-garden')

  const { group, light } = libraryGarden(campus.courtyard!, campus.elevation)
  const lamps = group.getObjectByName('garden-lamps')!

  expect(lamps?.children).toHaveLength(2)
  for (const pole of lamps.children) {
    const bulbs = pole.children.filter((o) => o instanceof Mesh)
    const top = bulbs.find((o) => o.position.x === 0)!

    expect(bulbs).toHaveLength(3)
    for (const side of bulbs.filter((o) => o !== top)) {
      expect(top.position.y).toBeGreaterThan(side.position.y)
      expect(top.scale.y).toBeGreaterThan(side.scale.y)
    }
  }

  light.userData.setDusk(0)
  expect(light.visible).toBe(false)
  light.userData.setDusk(1)
  expect(light.visible).toBe(true)

  const surface = light.children[0]

  assert(surface instanceof Mesh)

  const vertices = surface.geometry.getAttribute('position')

  let onPaving = false,
    onGrass = false

  for (let i = 0; i < vertices.count; i++) {
    const height =
      vertices.getY(i) - campus.elevation(vertices.getX(i), vertices.getZ(i))

    if (height < 0.13) onPaving = true
    if (height > 0.25) onGrass = true
  }

  expect(onPaving && onGrass).toBe(true)
})

it('广场北面的新行政楼单独可选，办公楼与数字图书馆共用一段墙，按各自时段熄灯', async () => {
  const { placeName } = await import('@/components/cqupt-campus/data/landmarks')
  const { venueKind } = await import('@/components/cqupt-campus/data/venues')

  const { litWindows } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const office = campus.buildings.find((p) => p.name === '新行政楼')!

  expect(office).toBeDefined()
  expect(placeName(office, 'en')).toBe('New Administration Building')
  expect(office.levels).toBeGreaterThanOrEqual(4)
  expect(venueKind(office)).toBe('office')
  expect(Math.abs(office.box.maxY - library.box.minY)).toBeLessThan(1.5)

  const [joint, elbow] = [library.rings[0][0], library.rings[0].at(-2)]

  expect(office.rings[0]).toContainEqual(joint)
  expect(office.rings[0]).toContainEqual(elbow)
  expect(litWindows(office, 20, 0, 60)).toBe(0)
  expect(litWindows(library, 20, 0, 60)).toBeGreaterThan(0)
})

it('玻璃横档在门框两侧收口，门洞内没有悬空线条', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const visit = visitor.visit
  const building = makeBuilding(library, campus.elevation, visit)
  const front = building.shell.getObjectByName('library-front')!
  let measured = 0

  for (const line of front.children.filter((o) => o instanceof LineSegments2)) {
    const { instanceStart: a, instanceEnd: b } = line.geometry.attributes

    for (let i = 0; i < a.count; i++) {
      const h = a.getY(i) - building.base

      if (h < 0.1 || h > 2.69 || Math.abs(a.getY(i) - b.getY(i)) > 0.02)
        continue

      const lateral = (buf: typeof a) =>
        (buf.getX(i) - visit!.door[0]) * visit!.u[0] +
        (buf.getZ(i) - visit!.door[1]) * visit!.u[1]

      const depth =
        (a.getX(i) - visit!.door[0]) * visit!.n[0] +
        (a.getZ(i) - visit!.door[1]) * visit!.n[1]

      if (Math.abs(depth) > 0.5) continue

      const ends = [lateral(a), lateral(b)]

      measured++
      expect(Math.min(...ends) > 1.14 || Math.max(...ends) < -1.14).toBe(true)
    }
  }

  expect(measured).toBeGreaterThan(0)
})

it('读者的引导线标注数字图书馆，坐下时收起，离馆后指回出发地', async () => {
  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const { visitPose } =
    await import('@/components/cqupt-campus/sim/traffic/visits')

  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const visit = visitor.visit
  const building = makeBuilding(library, campus.elevation, visit)
  let height: number | undefined

  const project = (p: Vector3): [number, number] => {
    height = p.y

    return [p.x, p.z]
  }

  const guide = selectedRoute(
    visit!.path,
    building.routeHeight,
    'student',
    1,
    campus.boundary,
    project,
  )

  try {
    const pose = (d: number, returning: boolean, waiting: boolean) =>
      visitPose(
        {
          ...visit!.path.at(d),
          speed: 0,
          distance: d,
          returning,
          waiting,
        },
        visit!,
      )

    const approaching = pose(visit!.gate - 20, false, false)

    expect(approaching.destination).toBe('数字图书馆')

    const marker = guide.update(approaching, 0)

    expect(marker![0]).toBeCloseTo(visit!.seat[0])
    expect(marker![1]).toBeCloseTo(visit!.seat[1])
    expect(height).toBeCloseTo(building.base + 0.24)

    const seated = pose(visit!.path.length, false, true)

    expect(seated.destination).toBeFalsy()
    expect(guide.update(seated, 1)).toBeNull()

    const leaving = pose(visit!.gate - 20, true, false)
    const origin = visit!.path.at(0)

    expect(leaving.destination).toBe(visit!.origin)
    expect(guide.update(leaving, 2)!.slice(0, 2)).toEqual([origin.x, origin.y])
  } finally {
    guide.dispose()
  }
})
