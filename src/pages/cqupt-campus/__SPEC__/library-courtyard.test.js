// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { makeCampus } from '../model'
import { makeTraffic } from '../simulation'

const data = (name) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

const terrain = readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8')
const campus = makeCampus(data('campus'), terrain, data('atlas'))
const library = campus.buildings.find((p) => p.name === '数字图书馆')
const visitor = makeTraffic(campus).find((p) => p.visit?.place === library)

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
    Math.hypot(visit.door[0] - centre[0], visit.door[1] - centre[1]),
  ).toBeLessThan(0.1)

  const { makeBuilding } = await import('../architecture')
  const building = makeBuilding(library, campus.elevation, visit)

  building.group.updateMatrixWorld(true)

  const outward = [-dy / span, dx / span]
  const walk = visit.path.at(visit.gate)

  expect(Math.hypot(walk.x - centre[0], walk.y - centre[1])).toBeLessThan(0.1)
  expect(building.base - campus.elevation(...visit.outside)).toBeLessThan(0.6)

  const ray = (along, height) => {
    const o = new Vector3(
      centre[0] + (along * dx) / span + outward[0],
      height,
      centre[1] + (along * dy) / span + outward[1],
    )

    return new Raycaster(o, new Vector3(-outward[0], 0, -outward[1]), 0, 1.9)
      .intersectObject(building.shell, true)
      .filter((hit) => hit.object.isMesh && hit.object.userData.fill)
  }

  expect(ray(0, building.base + 1.55)).toHaveLength(0)
  expect(ray(3, building.base + 1.55).length).toBeGreaterThan(0)
  expect(ray(0, building.base + 3.1).length).toBeGreaterThan(0)
})

it('从路边走过铺装广场到入口，读者脚下的路面连续且平缓', () => {
  const visit = visitor.visit
  const [kerb, landing] = visit.approach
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

it('广场北面的新行政楼单独可选，办公楼与数字图书馆共用一段墙，按各自时段熄灯', async () => {
  const { placeName } = await import('../landmarks')
  const { venueKind } = await import('../venues')
  const { litWindows } = await import('../campus-lighting')
  const office = campus.buildings.find((p) => p.name === '新行政楼')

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
  const { makeBuilding } = await import('../architecture')
  const visit = visitor.visit
  const building = makeBuilding(library, campus.elevation, visit)
  const front = building.shell.getObjectByName('library-front')
  let measured = 0

  for (const line of front.children.filter((o) => o.isLineSegments2)) {
    const { instanceStart: a, instanceEnd: b } = line.geometry.attributes

    for (let i = 0; i < a.count; i++) {
      const h = a.getY(i) - building.base

      if (h < 0.1 || h > 2.69 || Math.abs(a.getY(i) - b.getY(i)) > 0.02)
        continue

      const lateral = (buf) =>
        (buf.getX(i) - visit.door[0]) * visit.u[0] +
        (buf.getZ(i) - visit.door[1]) * visit.u[1]

      const depth =
        (a.getX(i) - visit.door[0]) * visit.n[0] +
        (a.getZ(i) - visit.door[1]) * visit.n[1]

      if (Math.abs(depth) > 0.5) continue

      const ends = [lateral(a), lateral(b)]

      measured++
      expect(Math.min(...ends) > 1.14 || Math.max(...ends) < -1.14).toBe(true)
    }
  }

  expect(measured).toBeGreaterThan(0)
})

it('读者的入馆引导线标注数字图书馆，坐下或离馆时收起目的地名', async () => {
  const { selectedRoute } = await import('../selected-route')
  const { visitPose } = await import('../visits')
  const { makeBuilding } = await import('../architecture')
  const visit = visitor.visit
  const building = makeBuilding(library, campus.elevation, visit)
  const project = (p) => [p.x, p.z, p.y]

  const guide = selectedRoute(
    visit.path,
    building.routeHeight,
    'student',
    1,
    campus.boundary,
    project,
  )

  try {
    const pose = (d, returning, waiting) =>
      visitPose(
        {
          ...visit.path.at(d),
          distance: d,
          returning,
          waiting,
        },
        visit,
      )

    const approaching = pose(visit.gate - 20, false, false)

    expect(approaching.destination).toBe('数字图书馆')

    const marker = guide.update(approaching, 0)

    expect(marker[0]).toBeCloseTo(visit.seat[0])
    expect(marker[1]).toBeCloseTo(visit.seat[1])
    expect(marker[2]).toBeCloseTo(building.base + 0.24)

    for (const [i, p] of [
      pose(visit.path.length, false, true),
      pose(visit.gate - 20, true, false),
    ].entries()) {
      expect(p.destination).toBeFalsy()
      expect(guide.update(p, i + 1)).toBeNull()
    }
  } finally {
    guide.dispose()
  }
})
