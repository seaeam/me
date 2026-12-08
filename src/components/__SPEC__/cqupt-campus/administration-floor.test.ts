// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import { type Object3D, Box3, Raycaster, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: s.length * 10 }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const world = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const place = world.buildings.find(
  (p) => p.id === 'new-administration-building',
)!

const visit = makeTraffic(world).find(
  (a) => a.visit?.place.id === place.id,
)!.visit

const building = makeBuilding(place, world.elevation, visit)

openSection(building, true)
assert(building.section)

const floors = building.section.floors
const inside = floors.map((f) => f.getObjectByName('inside'))

function visibleTask(level: number, task: string) {
  return building
    .section!.visitors.filter((p) => p.floor === level)
    .some((p) =>
      [0, 4, 8, 12, 16, 20, 24, 28, 30].some((time) => {
        const pose = positionOccupant(p, building, time, 10)

        return !pose.hidden && pose.detail === task
      }),
    )
}

it('入口端安排窗口、排队与等候，对侧会议厅有两区会议席和台上发言空间', () => {
  const foyer = inside[0]

  for (const part of [
    'reception-windows',
    'arrival-directory',
    'queue-belts',
    'waiting-lounge',
    'meeting-table',
    'conference-dais',
    'conference-screen',
  ])
    expect(foyer!.getObjectByName(part), part).toBeDefined()

  expect(foyer!.getObjectByName('office-desks')).toBeUndefined()

  const window = new Box3()
    .setFromObject(foyer!.getObjectByName('reception-windows')!)
    .getCenter(new Vector3())

  const stage = new Box3()
    .setFromObject(foyer!.getObjectByName('conference-dais')!)
    .getCenter(new Vector3())

  expect(
    Math.hypot(window.x - visit!.door[0], window.z - visit!.door[1]),
  ).toBeLessThan(27)
  expect(window.distanceTo(stage)).toBeGreaterThan(39)
  expect(
    building.section!.visitors.filter(
      (p) => p.floor === 1 && p.deskTask === 'takingNotes',
    ).length,
  ).toBeGreaterThan(20)
  expect(visibleTask(1, 'submittingForm')).toBe(true)
})

it.each([
  [
    2,
    [
      'archive-compact-shelves',
      'records-shelves',
      'document-imaging',
      'document-check',
    ],
    'filingRecords',
  ],
  [
    3,
    ['project-review-board', 'coordination-table', 'breakout-seating'],
    'checkingMilestones',
  ],
  [
    4,
    [
      'it-service-bench',
      'equipment-cart',
      'network-test-rack',
      'equipment-store',
      'diagnostic-worktop',
      'device-intake-counter',
      'office-desks',
    ],
    'testingConnection',
  ],
])('第 %i 层各有成片使用的设施，人物能实际操作', (floor, parts, task) => {
  for (const name of parts)
    expect(inside[floor - 1]!.getObjectByName(name), name).toBeDefined()

  expect(visibleTask(floor, task)).toBe(true)
})

function furnishingsAt(hall: Object3D, external: Object3D[] = []) {
  const solids: Object3D[] = []

  for (const item of [hall, ...external])
    item.traverse((o) => {
      if (o.userData.fill) solids.push(o)
    })

  const elevation = new Box3().setFromObject(hall).min.y
  const ring = place.rings[0]
  const corner = ring.at(-3)!
  const [a, b] = ring.slice(-2)
  const heading = Math.atan2(b[1] - a[1], b[0] - a[0])
  // The entrance is on the short end of the wing. At the central stair,
  // the thoroughfare runs a metre beyond the edge of the upper landing.
  const ray = new Raycaster()

  return (u: number, v: number) => {
    ray.set(
      new Vector3(
        corner[0] + Math.cos(heading) * u - Math.sin(heading) * v,
        elevation + 3,
        corner[1] + Math.sin(heading) * u + Math.cos(heading) * v,
      ),
      new Vector3(0, -1, 0),
    )

    return ray
      .intersectObjects(solids, false)
      .find((h) => h.point.y > elevation + 0.12)?.object.parent!.name
  }
}

it('电梯、卫生间逐层对齐；四层的主廊留出两米通行宽度并接到楼梯旁', () => {
  const lift: Vector3[] = [],
    bath: Vector3[] = []

  for (const hall of inside) {
    for (const [key, list] of [
      ['lift-cabins', lift],
      ['washroom-basins', bath],
    ] as const) {
      const object = hall!.getObjectByName(key)!

      expect(object, key).toBeDefined()
      list.push(new Box3().setFromObject(object).getCenter(new Vector3()))
    }

    const obstacle = furnishingsAt(hall!)

    expect(obstacle(39, 7), '电梯前壁').toBeDefined()
    for (let along = 7; along <= 49; along += 0.6)
      for (const v of [15, 16, 17]) {
        expect(obstacle(along, v), along + ' / ' + v).toBeUndefined()
      }
  }

  for (const positions of [lift, bath])
    for (const point of positions.slice(1))
      expect(
        Math.hypot(point.x - positions[0].x, point.z - positions[0].z),
      ).toBeLessThan(0.02)

  expect(building.section!.climber).toBeDefined()
  expect(floors[0].getObjectByName('visit-table')).toBeDefined()
})

it('首层访客桌旁可转入公共大厅，二层两间查阅室分别能从主廊进入', () => {
  const ground = furnishingsAt(inside[0]!, [
    floors[0].getObjectByName('visit-table')!,
  ])

  const archives = furnishingsAt(inside[1]!)

  function passage(
    obstacle: ReturnType<typeof furnishingsAt>,
    from: number[],
    to: number[],
  ) {
    const distance = Math.hypot(to[0] - from[0], to[1] - from[1])
    const steps = Math.ceil(distance / 0.13)

    for (let i = 0; i <= steps; i++) {
      const x = from[0] + ((to[0] - from[0]) * i) / steps,
        y = from[1] + ((to[1] - from[1]) * i) / steps

      for (const dx of [-0.31, 0, 0.31])
        for (const dy of [-0.31, 0, 0.31])
          expect(
            obstacle(x + dx, y + dy),
            x.toFixed(1) + ' / ' + y.toFixed(1),
          ).toBeUndefined()
    }
  }

  passage(ground, [0.8, 3], [0.8, 12.5])
  passage(ground, [0.8, 12.5], [7, 12.5])
  passage(ground, [7, 12.5], [7, 16])
  passage(ground, [49, 16], [52.5, 16])
  for (const x of [14.1, 25.6]) passage(archives, [x, 16], [x, 19.65])
})
