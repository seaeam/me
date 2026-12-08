// @vitest-environment jsdom
import type { CampusRoad } from '@/components/cqupt-campus/kernel/model-types'
import type { TrafficPath } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { campusFixture } from './model-fixture'
import { meshFixture, materialFixture } from './mesh-fixture'
import { readFileSync } from 'node:fs'
import { Mesh, Raycaster, Vector3 } from 'three'
import { trafficApproaches } from '@/components/cqupt-campus/sim/traffic/outdoor-walk'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { nearbyFootprints } from '@/components/cqupt-campus/kernel/footprint'
import { plateBoundary } from '@/components/cqupt-campus/kernel/plate-boundary'

configure({ colors: {}, locale: 'zh', present() {} })

const { streetLights } =
  await import('@/components/cqupt-campus/world/campus-scenery')

const { lightPools } =
  await import('@/components/cqupt-campus/world/campus-lighting')

function site(roads: CampusRoad[]) {
  return campusFixture({
    boundary: [
      [-200, -200],
      [200, -200],
      [200, 200],
      [-200, 200],
      [-200, -200],
    ],
    roads,
    elevation: () => 0,
    buildings: [],
    fields: [],
  })
}

it('车道穿过步道时，两侧灯杆避开步道中线', () => {
  const { posts } = streetLights(
    site([
      {
        kind: 'road' as const,
        id: 'road',
        use: 'service',
        points: [
          [-48, 0],
          [48, 0],
        ],
      },
      {
        kind: 'road' as const,
        id: 'road',
        use: 'path',
        points: [
          [0, -30],
          [0, 30],
        ],
      },
    ]),
  )

  expect(posts.length).toBeGreaterThan(1)
  expect(posts.some(([x, y]) => Math.abs(x) < 1.4 && Math.abs(y) < 30)).toBe(
    false,
  )
})

it('步行台阶的长坡中段两处以上有路灯，灯头朝向踏步', () => {
  const { posts } = streetLights(
    site([
      {
        kind: 'road' as const,
        id: 'road',
        use: 'steps',
        points: [
          [80, 0],
          [80, 76],
        ],
      },
    ]),
  )

  const stair = posts.filter(
    ([x, y]) => Math.abs(x - 80) < 6 && y > 5 && y < 71,
  )

  expect(stair.length).toBeGreaterThanOrEqual(2)
  for (const [x, , ax] of stair) expect((80 - x) * ax).toBeGreaterThan(0)
})

it('灯杆为校内人行、进楼转弯、骑行和机动车路线留出净距', () => {
  const data = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const model = makeCampus(
    data('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const actors = makeTraffic(model)
  const { posts } = streetLights(model, trafficApproaches(actors))
  const routes = new Map<TrafficPath, number>()

  function checkRoute(path: TrafficPath | null | undefined, clearance: number) {
    if (path) routes.set(path, Math.max(clearance, routes.get(path) ?? 0))
  }

  for (const actor of actors) {
    const motor = ['car', 'shuttle', 'van'].includes(actor.kind)

    checkRoute(actor.path, motor ? 1.4 : 0.5)

    const trip = actor.shuttleTrip

    if (!trip) continue

    checkRoute(trip.road, 1.4)
    for (const leg of [
      trip.approach,
      trip.origin?.route,
      trip.destination?.route,
      trip.exitWalk,
    ])
      checkRoute(leg, 0.5)
  }

  const nearbyPosts = nearbyFootprints(
    posts.map(([x, y]) => ({
      x,
      y,
      box: { minX: x, maxX: x, minY: y, maxY: y },
    })),
    Math.max(...routes.values()),
  )

  for (const [path, clearance] of routes) {
    let nearest = Infinity

    for (let at = 0; at < path.length; at += 0.4) {
      const p = path.at(at)

      for (const { x, y } of nearbyPosts(p.x, p.y)) {
        const dx = x - p.x
        const dy = y - p.y

        if (Math.abs(dx) <= clearance && Math.abs(dy) <= clearance)
          nearest = Math.min(nearest, Math.hypot(dx, dy))
      }
    }

    expect(
      nearest,
      actors.find((actor) => actor.path === path)?.id ?? 'shuttle walk',
    ).toBeGreaterThan(clearance)
  }
})

it('夜灯照到双向车道和行人的路肩，沿路逐渐减弱，黎明后收起', () => {
  const road = lightPools([[0, 0, 0, 1]], () => 0)

  road.userData.setDusk(1)

  const [glow] = road.children

  const surface = new Mesh(
    meshFixture(glow).geometry,
    meshFixture(glow).material,
  )

  const ray = new Raycaster()

  function alpha(x: number, z: number) {
    ray.set(new Vector3(x, 4, z), new Vector3(0, -1, 0))

    const hit = ray.intersectObject(surface)[0]

    if (!hit) return 0

    const { a, b, c } = hit.face!,
      bary = hit.barycoord

    const colors = meshFixture(glow).geometry.attributes.color

    return (
      (colors.getW(a) * bary!.x +
        colors.getW(b) * bary!.y +
        colors.getW(c) * bary!.z) *
      materialFixture(glow).opacity
    )
  }

  expect(alpha(0, 2.45)).toBeGreaterThan(0.1)
  expect(alpha(0, 4.45)).toBeGreaterThan(0.05)
  expect(alpha(0, 7.15)).toBeGreaterThan(0)
  expect(alpha(5, 3)).toBeGreaterThan(0)
  expect(alpha(7, 3)).toBeLessThan(alpha(5, 3))
  expect(alpha(18, 3)).toBe(0)
  road.userData.setDusk(0.5)
  expect(alpha(0, 2.45)).toBeLessThan(0.12)
  road.userData.setDusk(0)
  expect(road.visible).toBe(false)
})

it('校界处的光斑使用与车辆相同的裁剪，黄昏渐亮作用于实际绘制材质', () => {
  const boundary = plateBoundary([
    [0, 0],
    [20, 0],
    [20, 20],
    [0, 20],
    [0, 0],
  ])

  const pools = lightPools([[1, 8, 0, 1]], () => 0, boundary)
  const mesh = pools.children[0]

  const shader = {
    uniforms: {},
    vertexShader: '#include <clipping_planes_vertex>',
    fragmentShader: '#include <clipping_planes_fragment>',
  }

  Reflect.apply(materialFixture(mesh).onBeforeCompile, materialFixture(mesh), [
    shader,
  ])
  expect(Reflect.get(shader.uniforms, 'plateEdges')).toBeDefined()
  pools.userData.setDusk(0.5)

  const dim = materialFixture(mesh).opacity

  pools.userData.setDusk(1)
  expect(materialFixture(mesh).opacity).toBeGreaterThan(dim)
  boundary.dispose()
})
