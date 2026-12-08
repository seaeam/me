// @vitest-environment jsdom
import { meshFixture } from './mesh-fixture'
import { Mesh } from 'three'
import type { Object3D } from 'three'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { CampusField } from '@/components/cqupt-campus/kernel/model-types'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { stadiumLayout } from '@/components/cqupt-campus/world/sports/athletics'
import {
  contains,
  segmentDistance,
} from '@/components/cqupt-campus/kernel/footprint'
import { markFieldEvents } from '@/components/cqupt-campus/world/sports/field-events'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { poolLanes } from '@/components/cqupt-campus/sim/activities/swimming'
import { makeProjection } from '@/components/cqupt-campus/kernel/projection'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { tennisCourtAngle } from '@/components/cqupt-campus/sim/activities/tennis-rally'

configure({ colors: {}, locale: 'zh', present() {} })

const { spectatorStand } =
  await import('@/components/cqupt-campus/world/sports/spectator-stand')

const { outdoorBasketball } =
  await import('@/components/cqupt-campus/world/sports/sports-hall')

const { swimmingPools } =
  await import('@/components/cqupt-campus/world/campus-scenery')

const { outdoorTennis } =
  await import('@/components/cqupt-campus/world/sports/tennis-court')

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const geo = (n: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + n + '.geojson', 'utf8'),
  )

const campus = makeCampus(
  geo('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  geo('atlas'),
)

const field = (name: string) => campus.fields.find((p) => p.name === name)

function vertices(group: Object3D, name: string) {
  const part = requiredFixture(group.getObjectByName(name))

  expect(part, name).toBeDefined()
  group.updateMatrixWorld(true)

  const points: [number, number, number][] = []

  part.traverse((o) => {
    if (!(o instanceof Mesh)) return

    const g = o.geometry.attributes

    if (!g) return

    for (const a of g.instanceStart
      ? [g.instanceStart, g.instanceEnd]
      : [g.position]) {
      if (!a) continue

      for (let i = 0; i < a.count; i++) {
        const p = o.localToWorld(new Vector3().fromBufferAttribute(a, i))

        points.push([p.x, p.z, p.y])
      }
    }
  })
  expect(points.length).toBeGreaterThan(0)

  return points
}

function drawnSegments(group: Object3D, name: string) {
  group.updateWorldMatrix(true, true)

  const model = requiredFixture(group.getObjectByName(name))
  const lines = []

  for (const mesh of model.children) {
    const { instanceStart, instanceEnd } = meshFixture(mesh).geometry.attributes

    if (!instanceStart) continue

    for (let i = 0; i < instanceStart.count; i++) {
      lines.push(
        [instanceStart, instanceEnd].map((a) => {
          const p = mesh.localToWorld(new Vector3().fromBufferAttribute(a, i))

          return [p.x, p.z] as Coordinate
        }),
      )
    }
  }

  return lines
}

function clearance(points: number[][], segments: Coordinate[][]) {
  return points.reduce(
    (nearest, [x, y]) =>
      Math.min(
        nearest,
        ...segments.map(([a, b]) => segmentDistance(x, y, a, b)),
      ),
    Infinity,
  )
}

function trackCoordinates(
  layout: ReturnType<typeof stadiumLayout>,
  p: number[],
) {
  const origin = layout.point(0, 0)

  return [layout.point(1, 0), layout.point(0, 1)].map(
    (a) =>
      (p[0] - origin[0]) * (a[0] - origin[0]) +
      (p[1] - origin[1]) * (a[1] - origin[1]),
  )
}

it('太极的两队替补席分居中线两侧，整座雨棚在足球边线与内道之间', () => {
  const f = requiredFixture(field('太极运动场')),
    l = stadiumLayout(f),
    g = spectatorStand(f, campus.elevation)

  expect(
    g
      .getObjectByName('team-dugouts')!
      .children.some((m) => m.userData.fill === 'glass'),
  ).toBe(true)

  const points = vertices(g, 'team-dugouts').map((p) => trackCoordinates(l, p))

  expect(points.some(([x]) => x < -5)).toBe(true)
  expect(points.some(([x]) => x > 5)).toBe(true)
  expect(Math.min(...points.map(([, y]) => Math.abs(y)))).toBeGreaterThan(
    l.halfWidth + 0.8,
  )
  expect(Math.max(...points.map(([, y]) => Math.abs(y)))).toBeLessThan(
    l.radius - 0.3,
  )
})

it('风华的沙坑测量与整沙器具位于端区；终点标记贴地横跨八道', () => {
  const f = requiredFixture(field('风华运动场')),
    l = stadiumLayout(f),
    g = spectatorStand(f, campus.elevation)

  const markings: Coordinate[][] = []

  markFieldEvents(f, l, (points, _, stroke) => {
    if (stroke)
      for (let i = 1; i < points.length; i++)
        markings.push([points[i - 1], points[i]])
  })

  const kit = vertices(g, 'long-jump-equipment')

  expect(clearance(kit, markings)).toBeGreaterThan(0.35)
  for (const p of kit) {
    const [x, y] = trackCoordinates(l, p)

    expect(x).toBeLessThan(-l.halfLength - 1)
    expect(
      Math.hypot(Math.max(0, Math.abs(x) - l.straight / 2), y),
    ).toBeLessThan(l.radius - 0.3)
  }

  const finish = vertices(g, 'track-finish')
  const lateral = finish.map((p) => Math.abs(trackCoordinates(l, p)[1]))

  expect(Math.max(...lateral) - Math.min(...lateral)).toBeGreaterThan(9)
  for (const [x, y, z] of finish)
    expect(z - campus.elevation(x, y)).toBeLessThan(0.08)
})

function outsideCourts(
  field: CampusField,
  group: Object3D,
  names: readonly string[],
  margin: number,
) {
  const edges = field.courts!.flatMap((c) =>
    c.frame.map((a, i: number) => [a, c.frame[(i + 1) % 4]]),
  )

  for (const name of names) {
    const points = vertices(group, name)

    expect(
      points.every((p) => contains(p, field.rings[0])),
      name,
    ).toBe(true)
    expect(
      points.some((p) => field.courts!.some((c) => contains(p, c.frame))),
      name,
    ).toBe(false)
    expect(clearance(points, edges), name).toBeGreaterThan(margin)
  }
}

it('桂花两场共用一处遮雨补给点，雨棚、饮水和器材均在比赛线以外', () => {
  const f = requiredFixture(field('桂花篮球场')),
    g = outdoorBasketball(f, campus.elevation)

  outsideCourts(
    f,
    g,
    ['courtside-shelter', 'bottle-filler', 'ball-storage'],
    1.5,
  )
  expect(
    vertices(g, 'courtside-shelter').some(
      ([x, y, z]) => z > campus.elevation(x, y) + 2,
    ),
  ).toBe(true)
})

it('灯光九场的比赛记录台和外围挡球网均留出安全缓冲', () => {
  const f = requiredFixture(field('灯光篮球场')),
    g = outdoorBasketball(f, campus.elevation)

  outsideCourts(f, g, ['court-officials', 'perimeter-ball-net'], 1.6)
  expect(
    vertices(g, 'perimeter-ball-net').some(
      ([x, y, z]) => z > campus.elevation(x, y) + 2.5,
    ),
  ).toBe(true)
})

it('风雨下层球台分区挡板与球车留在台外，楼上记录席避开篮球比赛线', () => {
  const f = requiredFixture(
      campus.buildings.find((p) => p.name === '风雨操场'),
    ),
    b = makeBuilding(f, campus.elevation)

  openSection(b, true)

  const [ground, upper] = b.section!.floors

  for (const name of ['table-court-dividers', 'table-kit-cart']) {
    const p = vertices(ground, name)
    const top = vertices(ground, 'table-tops')

    expect(
      p.every(([x, y]) =>
        top.every(([tx, ty]) => Math.hypot(x - tx, y - ty) > 1),
      ),
    ).toBe(true)
  }

  const scorers = vertices(upper, 'indoor-scorers')

  expect(scorers.every((p) => contains(p, f.rings[0]))).toBe(true)
  expect(
    clearance(scorers, drawnSegments(upper, 'court-boundaries')),
  ).toBeGreaterThan(1.2)

  const dividers = drawnSegments(ground, 'table-court-dividers')
  const samples = []

  for (const player of b.section!.visitors.filter(
    (p) => p.floor === 1 && p.play,
  )) {
    for (let t = 0; t < 3; t += 0.1) {
      positionOccupant(player, b, t, 10)

      const p = player.group.getWorldPosition(new Vector3())

      samples.push([p.x, p.z])
    }
  }

  expect(samples.length).toBeGreaterThan(80)
  expect(clearance(samples, dividers)).toBeGreaterThan(2)

  expect(upper.getObjectByName('table-kit-cart')).toBeUndefined()
})

it('泳池浮绳位于相邻泳道之间，登岸梯和救生设备均避开转身区与北侧小池', () => {
  const f = requiredFixture(field('游泳池')),
    { group } = swimmingPools(f, campus.elevation)

  const long = f.poolOutlines!.filter((p) => p.lanes),
    small = requiredFixture(f.poolOutlines!.find((p) => !p.lanes))

  const lanes = long.flatMap(poolLanes)
  const ropes = vertices(group, 'pool-lane-ropes')

  const fullRopes = drawnSegments(group, 'pool-lane-ropes').filter(
    ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > 48,
  )

  expect(fullRopes).toHaveLength(17)

  const shortened = drawnSegments(group, 'pool-lane-ropes').filter(([a, b]) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])

    return length > 40 && length < 42
  })

  expect(shortened).toHaveLength(1)
  expect(ropes.some((p) => contains(p, long[0].ring))).toBe(true)
  expect(ropes.some((p) => contains(p, long[1].ring))).toBe(true)
  for (const name of [
    'pool-lane-ropes',
    'pool-exit-ladders',
    'pool-rescue-stations',
  ]) {
    const p = vertices(group, name)

    expect(p.every((q) => contains(q, f.rings[0]))).toBe(true)
    expect(p.some((q) => contains(q, small.ring))).toBe(false)
    expect(
      Math.min(
        ...p.map(([x, y]) =>
          Math.min(...lanes.map(([a, b]) => segmentDistance(x, y, a, b))),
        ),
      ),
    ).toBeGreaterThan(0.68)
  }
})

it('西长池的两层跳水台挑出南岸，楼梯和承台落在池岸，入水区与泳客分隔', () => {
  const f = requiredFixture(field('游泳池'))
  const { group, base } = swimmingPools(f, campus.elevation)
  const [west, east, small] = f.poolOutlines!
  const wet = (p: number[]) => contains(p, west.ring)
  const boards = vertices(group, 'pool-diving-platforms')
  const edge = west.ring.slice(2, 4)
  const water = base - 0.13

  for (const [level, overhang] of [
    [3, 1.95],
    [5, 2.9],
  ] as const) {
    const tips = boards.filter(
      ([x, y, z]) => wet([x, y]) && Math.abs(z - water - level) < 0.02,
    )

    expect(tips.length).toBeGreaterThan(0)
    expect(
      Math.max(
        ...tips.map(([x, y]) => segmentDistance(x, y, edge[0], edge[1])),
      ),
    ).toBeGreaterThan(overhang)

    const lip = tips.filter(
      ([x, y]) => segmentDistance(x, y, edge[0], edge[1]) > overhang,
    )

    const centre = new Vector3(
      ...[0, 2, 1].map(
        (i) =>
          (Math.min(...lip.map((p) => p[i])) +
            Math.max(...lip.map((p) => p[i]))) /
          2,
      ),
    )

    const { direction } = makeProjection()

    const ray = new Raycaster(
      centre.clone().addScaledVector(direction, 20),
      direction.clone().negate(),
    )

    const visible = requiredFixture(
      ray.intersectObject(group, true).find((hit) => hit.object.userData.fill),
    )

    expect(visible.point.y).toBeCloseTo(water + level, 1)
  }

  for (const name of ['pool-diving-stairs', 'pool-diving-supports']) {
    const points = vertices(group, name)

    expect(
      points.every(
        (p) => contains(p, f.rings[0]) && !wet(p) && !contains(p, small.ring),
      ),
    ).toBe(true)
    expect(Math.min(...points.map((p) => p[2]))).toBeLessThan(base + 0.12)
    expect(Math.max(...points.map((p) => p[2]))).toBeGreaterThan(water + 4.65)
  }

  const rail = vertices(group, 'pool-diving-rails')

  expect(Math.max(...rail.map((p) => p[2]))).toBeGreaterThan(water + 5.9)

  const swimmers = poolLanes(west).filter((_, i) => i % 3 === 1)

  for (const p of [...boards, ...vertices(group, 'pool-diving-divider')]) {
    expect(contains(p, f.rings[0])).toBe(true)
    expect(contains(p, small.ring) || contains(p, east.ring)).toBe(false)
    expect(
      Math.min(...swimmers.map(([a, b]) => segmentDistance(p[0], p[1], a, b))),
    ).toBeGreaterThan(1.1)
  }

  const buoyPositions = vertices(group, 'pool-diving-divider').filter(
    (p) => p[2] > water + 0.13,
  )

  expect(buoyPositions.length).toBeGreaterThan(0)

  const stations = new Set(buoyPositions.map((p) => Math.round(p[0] * 1.55)))

  expect(stations.size).toBeGreaterThanOrEqual(7)

  const dividers = drawnSegments(group, 'pool-diving-divider')

  expect(
    dividers.some(
      ([a, b]) =>
        Math.hypot(a[0] - b[0], a[1] - b[1]) > 4.8 &&
        segmentDistance(a[0], a[1], edge[0], edge[1]) > 8,
    ),
  ).toBe(true)
})

it('两个长池北端每一道都有低矮出发台，平台面向泳道，弧形小池保持独立', () => {
  const f = requiredFixture(field('游泳池')),
    { group, base } = swimmingPools(f, campus.elevation)

  const starts = vertices(group, 'pool-starting-blocks')
  const basins = f.poolOutlines!.filter((p) => p.lanes)
  const lanes = basins.flatMap(poolLanes)

  for (const [a, b] of lanes) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])

    const cx = a[0] - (0.35 * (b[0] - a[0])) / length,
      cy = a[1] - (0.35 * (b[1] - a[1])) / length

    const near = starts.filter(([x, y]) => Math.hypot(x - cx, y - cy) < 0.85)

    expect(near.length).toBeGreaterThan(0)
    expect(near.some((p) => Math.abs(p[2] - base - 0.65) < 0.015)).toBe(true)
    expect(Math.max(...near.map((p) => p[2])) - base).toBeCloseTo(0.81, 1)
  }

  expect(
    starts.every(
      (p) => contains(p, f.rings[0]) && !contains(p, f.poolOutlines![2].ring),
    ),
  ).toBe(true)
})

it('中心网球场的高椅及换边席用宽场缝，四场底线后保留追球空间', () => {
  const f = requiredFixture(field('中心网球场')),
    g = outdoorTennis(f, campus.elevation),
    angle = tennisCourtAngle(f)

  for (const name of ['umpire-chair', 'changeover-seats']) {
    for (const [x, y] of vertices(g, name)) {
      expect(contains([x, y], f.rings[0])).toBe(true)
      for (const [cx, cy] of f.tennisCenters!) {
        const side = (x - cx) * Math.cos(angle) + (y - cy) * Math.sin(angle)

        expect(Math.abs(side)).toBeGreaterThan(10.97 / 2 + 2)
      }
    }
  }
})

it('六处室外运动场的球、运动员和看台观众在两天的活动中均让开新增设施', () => {
  const cases: [
    string,
    (f: CampusField, level: typeof campus.elevation) => Object3D,
    string[],
  ][] = [
    ['太极运动场', spectatorStand, ['team-dugouts']],
    ['风华运动场', spectatorStand, ['long-jump-equipment']],
    [
      '桂花篮球场',
      outdoorBasketball,
      ['courtside-shelter', 'bottle-filler', 'ball-storage'],
    ],
    [
      '灯光篮球场',
      outdoorBasketball,
      ['court-officials', 'perimeter-ball-net'],
    ],
    [
      '游泳池',
      (f, level) => swimmingPools(f, level).group,
      ['pool-lane-ropes', 'pool-exit-ladders', 'pool-rescue-stations'],
    ],
    ['中心网球场', outdoorTennis, ['umpire-chair', 'changeover-seats']],
  ]

  for (const [venue, build, fixtures] of cases) {
    const f = requiredFixture(field(venue)),
      g = build(f, campus.elevation)

    const edges = fixtures.flatMap((name: string) => drawnSegments(g, name))

    const team = makeTraffic({
      fields: [f],
      roads: [],
      buildings: [],
      elevation: campus.elevation,
    }).filter((a) => a.sport?.field === f || a.venueId === f.id)

    const samples = []

    for (const day of [0, 1])
      for (const actor of team)
        for (let second = 0; second < 70; second += 2.3) {
          const p = actor.pose(second + day * 360, 10 + day * 24)

          if (!p.hidden) samples.push([p.x, p.y])
        }

    expect(samples.length, venue).toBeGreaterThan(200)
    expect(clearance(samples, edges), venue).toBeGreaterThan(0.68)
  }
})

it('太极和风华的跑者从真实跑道返寝时绕开替补席、沙坑器材', () => {
  const actors = makeTraffic({ ...campus, studentSample: 0 })

  for (const [venue, fixture, slot, time] of [
    ['太极运动场', 'team-dugouts', 4, 76],
    ['风华运动场', 'long-jump-equipment', 7, 79],
  ] as const) {
    const f = requiredFixture(field(venue))

    const runner = actors.filter(
      (a) => a.sport?.field === f && a.kind === 'runner',
    )[slot - 1]

    const p = runner.pose(time, 10)
    const route = requiredFixture(runner.sport!.walk!([p.x, p.y], slot))

    expect(route, venue).toBeTruthy()

    const sample = []

    for (let d = 0; d < Math.min(route.length, 150); d += 0.45) {
      const q = route.at(d)

      sample.push([q.x, q.y])
    }

    const lines = drawnSegments(spectatorStand(f, campus.elevation), fixture)

    expect(clearance(sample, lines), venue).toBeGreaterThan(0.7)
  }
})
