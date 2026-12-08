// @vitest-environment jsdom
import { meshFixture } from './mesh-fixture'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Box3, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

it('八教三楼的学生面向电脑就座，公告列出的三间机房都留出由后门通往讲台的走道', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const data = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const model = makeCampus(
    data('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const hall = requiredFixture(
    model.buildings.find((b) => b.name === '第八教学楼'),
  )

  const visit = makeTraffic(model).find((a) => a.visit?.place === hall)?.visit
  const building = makeBuilding(hall, model.elevation, visit)

  openSection(building, true)
  building.group.updateMatrixWorld(true)

  const { floors, visitors, teachingRoom, storey } = building.section!

  if (!teachingRoom) throw new Error('Expected a teaching room')

  expect(floors[2].getObjectByName('computer-displays')).toBeDefined()
  for (const [i, floor] of floors.entries()) {
    expect(Boolean(floor.getObjectByName('computer-inputs'))).toBe(i === 2)
  }

  const base = building.base + 2 * storey

  const participants = visitors.filter(
    (v) => v.floor === 3 && contains([v.seat[0], v.seat[1]], teachingRoom),
  )

  expect(participants.length).toBeGreaterThan(3)

  const ray = new Raycaster()
  const down = new Vector3(0, -1, 0)

  function height(name: string, x: number, z: number) {
    ray.set(new Vector3(x, base + 3, z), down)

    const hits = ray.intersectObjects(
      floors[2]
        .getObjectByName(name)!
        .children.filter(
          (n) =>
            'isMesh' in n &&
            n.isMesh &&
            !('isLineSegments2' in n && n.isLineSegments2),
        ),
    )

    return hits[0] ? hits[0].point.y - base : 0
  }

  for (const {
    seat: [x, z, heading, rise],
  } of participants) {
    expect(contains([x, z], teachingRoom)).toBe(true)
    expect(rise).toBe(0)

    const at = (distance: number): Coordinate => [
      x + Math.cos(heading) * distance,
      z + Math.sin(heading) * distance,
    ]

    expect(height('computer-desks', ...at(0.71))).toBeCloseTo(0.76)
    expect(height('computer-inputs', ...at(0.71))).toBeGreaterThan(0.76)
    expect(height('computer-displays', ...at(1.03))).toBeGreaterThan(1.1)
  }

  const board = requiredFixture(floors[2].getObjectByName('lab-boards'))

  const panels = requiredFixture(
    board.children.find((n) => n.userData.fill === 'glass'),
  )

  const positions = meshFixture(panels).geometry.attributes.position
  const boards: Box3[] = []

  for (let i = 0; i < positions.count; i++) {
    const corner = new Vector3().fromBufferAttribute(positions, i)
    let panel = boards.find((box) => box.distanceToPoint(corner) < 3.5)

    if (!panel) {
      panel = new Box3()
      boards.push(panel)
    }

    panel.expandByPoint(corner)
  }

  expect(boards).toHaveLength(3)

  const labs = building.section!.computerLabs

  expect(Object.keys(labs)).toEqual(['8321', '8331', '8332'])

  const located = new Set()

  for (const lab of Object.values(labs)) {
    expect(lab.level).toBe(3)

    const inRoom = boards.filter((board) => {
      const p = board.getCenter(new Vector3())

      return contains([p.x, p.z], lab.corners)
    })

    expect(inRoom).toHaveLength(1)
    located.add(inRoom[0])
  }

  expect(located.size).toBe(3)

  const [a, b, , d] = teachingRoom
  const width = Math.hypot(b[0] - a[0], b[1] - a[1])
  const depth = Math.hypot(d[0] - a[0], d[1] - a[1])

  const point = (x: number, y: number): Coordinate => [
    a[0] + (x / width) * (b[0] - a[0]) + (y / depth) * (d[0] - a[0]),
    a[1] + (x / width) * (b[1] - a[1]) + (y / depth) * (d[1] - a[1]),
  ]

  expect(floors[2].getObjectByName('instructor-station')).toBeDefined()
  expect(height('instructor-station', ...point(1.26, 1.08))).toBeGreaterThan(
    0.74,
  )
  // Move sideways behind the first bank with the chairs in use.
  for (let y = 3.33; y < 4.02; y += 0.07)
    for (let x = width / 2; x < width - 0.56; x += 0.28) {
      const p = point(x, y)

      expect(
        height('computer-chairs', ...p) || height('computer-desks', ...p),
      ).toBe(0)
    }

  const centres = boards.map((board) => board.getCenter(new Vector3()))

  const reference = requiredFixture(
    centres.find((p) => contains([p.x, p.z], teachingRoom)),
  )

  for (const centre of centres) {
    for (let v = 0.15; v < 0.95; v += 0.05)
      for (const x of [-0.48, 0, 0.48]) {
        const [px, pz] = point(width / 2 + x, depth * v)

        for (const name of [
          'computer-desks',
          'computer-chairs',
          'computer-displays',
        ])
          expect(
            height(
              name,
              px + centre.x - reference.x,
              pz + centre.z - reference.z,
            ),
          ).toBe(0)
      }
  }
})
