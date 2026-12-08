// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import { Mesh, Raycaster, Vector3 } from 'three'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

async function openBuilding(name: string) {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const campus = makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
  )

  const place = campus.buildings.find((p) => p.name === name)!
  const visit = makeTraffic(campus).find((a) => a.visit?.place === place)?.visit
  const building = makeBuilding(place, campus.elevation, visit)

  openSection(building, true)
  assert(building.section)
  building.group.updateMatrixWorld(true)

  return building
}

it('老图书馆入口层可单独取景报告厅，保留同层阅览桌和上层书架', async () => {
  const b = await openBuilding('老图书馆')
  const { place: old, visit } = b
  const { floors, teachingRoom: hall } = b.section!

  expect(hall).toHaveLength(4)
  expect(hall!.every((p) => contains(p, old.rings[0]))).toBe(true)

  const [left, right, , rear] = hall!

  const point = (u: number, v: number) =>
    left.map((n, i) => n + u * (right[i] - n) + v * (rear[i] - n))

  const door = point(0.5, 1)

  expect(
    Math.hypot(door[0] - visit!.door[0], door[1] - visit!.door[1]),
  ).toBeLessThan(16)
  expect(floors[0].getObjectByName('reading-desks')).toBeDefined()
  expect(floors[1].getObjectByName('shelves')).toBeDefined()
  expect(floors[1].getObjectByName('lecture-stage')).toBeUndefined()

  const height = (part: string, u: number, v: number) => {
    const [x, z] = point(u, v)

    const ray = new Raycaster(
      new Vector3(x, b.base + 5, z),
      new Vector3(0, -1, 0),
    )

    const meshes = floors[0]
      .getObjectByName(part)!
      .children.filter((o) => o.userData.fill)

    return (ray.intersectObjects(meshes)[0]?.point.y ?? b.base) - b.base
  }

  expect(height('lecture-stage', 0.5, 0.09)).toBeGreaterThan(0.25)
  expect(height('lecture-lectern', 0.23, 0.1)).toBeGreaterThan(1)
  expect(height('lecture-stage', 0.5, 0.55)).toBe(0)

  // Scan across the rendered chair backs. The centre and both side aisles
  // stay clear on every row, and all seats have a writing surface in front.
  let rows = 0,
    previous = false,
    seats = 0

  for (let v = 0.22; v < 0.96; v += 0.003) {
    const hasBack = height('lecture-seats', 0.5 - 0.08, v) > 0.75

    if (hasBack && !previous) {
      rows++
      for (const aisle of [0.04, 0.5, 0.96])
        expect(height('lecture-seats', aisle, v)).toBe(0)

      let inSeat = false

      for (let u = 0.025; u < 0.98; u += 0.008) {
        const back = height('lecture-seats', u, v) > 0.75

        if (back && !inSeat) {
          seats++
          expect(height('lecture-tables', u, v - 0.042)).toBeGreaterThan(0.7)
        }

        inSeat = back
      }
    }

    previous = hasBack
  }

  expect(rows).toBeGreaterThan(6)
  expect(seats).toBeGreaterThanOrEqual(100)
  expect(floors[0].getObjectByName('projection-screen')).toBeDefined()
  expect(
    b
      .section!.visitors.filter((g) => g.floor === 1)
      .every((g) => !contains([g.seat[0], g.seat[1]], hall!)),
  ).toBe(true)
})

it('逸夫楼剖面中的中央讲台、三块报告屏和逐排升高的弧形席位都落在楼体内', async () => {
  const b = await openBuilding('通信学院和逸夫楼')
  const { place } = b
  const { floors, teachingRoom } = b.section!

  expect(teachingRoom).toHaveLength(4)
  expect(teachingRoom!.every((p) => contains(p, place.rings[0]))).toBe(true)
  expect(
    floors.slice(1).every((floor) => !floor.getObjectByName('forum-tiers')),
  ).toBe(true)

  const west = Math.min(...place.rings[0].map(([x]) => x))
  const middle = (teachingRoom![0][0] + teachingRoom![2][0]) / 2

  expect(middle - west).toBeLessThan(15)

  const [a, right, , back] = teachingRoom!
  const width = Math.hypot(right[0] - a[0], right[1] - a[1])
  const depth = Math.hypot(back[0] - a[0], back[1] - a[1])

  const point = (x: number, y: number) =>
    a.map(
      (v: number, i: number) =>
        v +
        (x / width + 0.5) * (right[i] - a[i]) +
        (y / depth + 0.5) * (back[i] - a[i]),
    )

  const height = (name: string, x: number, y: number) => {
    const [wx, wy] = point(x, y)

    const ray = new Raycaster(
      new Vector3(wx, b.base + 6, wy),
      new Vector3(0, -1, 0),
    )

    const meshes =
      floors[0]
        .getObjectByName(name)
        ?.children.filter((o) => o.userData.fill) ?? []

    return (ray.intersectObjects(meshes)[0]?.point.y ?? b.base) - b.base
  }

  for (const x of [-5, 0, 5])
    expect(height('forum-screens', x, -depth / 2 + 0.22)).toBeGreaterThan(2)

  expect(height('lecture-lectern', 0, -depth / 2 + 1.45)).toBeGreaterThan(1.1)

  const focus = -depth / 2 + 2

  for (const angle of [-0.8, 0, 0.8]) {
    const levels = [3.8, 4.95, 6.1, 7.25, 8.4].map((r) =>
      height('forum-tiers', r * Math.sin(angle), focus + r * Math.cos(angle)),
    )

    for (const [i, level] of levels.entries())
      expect(level).toBeCloseTo((i + 1) * 0.15, 2)
  }

  // The photographed front tables curve with their bank. Small gaps between
  // adjacent seats must not break the shared writing surface.
  const r = 6.1

  for (let angle = -0.27; angle <= 0.27; angle += 0.006) {
    expect(
      height(
        'lecture-tables',
        (r - 0.65) * Math.sin(angle),
        focus + (r - 0.65) * Math.cos(angle),
      ),
    ).toBeCloseTo(1.25, 2)
  }

  for (const angle of [-0.52, 0.52]) {
    const x = r * Math.sin(angle),
      y = focus + r * Math.cos(angle)

    expect(height('lecture-seats', x, y)).toBe(0)
    expect(height('lecture-tables', x, y)).toBe(0)
  }

  expect(floors[0].getObjectByName('lecture-seats')).toBeDefined()
  expect(floors[0].getObjectByName('workbenches')).toBeDefined()
})

it('逸夫楼二层可分别取景两间会议室，205 的会桌、旁听席和投影幕在同一个房间', async () => {
  const b = await openBuilding('通信学院和逸夫楼')
  const { place } = b
  const { floors, meetingRooms } = b.section!

  expect(Object.keys(meetingRooms ?? {})).toEqual(['205', '211'])

  const floor = floors[1]

  for (const [number, parts] of [
    [
      '205',
      [
        'conference-desks',
        'conference-screen',
        'conference-chairs',
        'conference-microphones',
      ],
    ],
    ['211', ['meeting-table']],
  ] as const) {
    const site = meetingRooms[number]

    expect(site.level).toBe(2)
    expect(site.corners.every((q) => contains(q, place.rings[0]))).toBe(true)
    expect(
      site.corners.some((q) =>
        contains(q, meetingRooms[number === '205' ? '211' : '205'].corners),
      ),
    ).toBe(false)
    for (const name of parts) {
      expect(floors[0].getObjectByName(name)).toBeUndefined()
      expect(floors[2].getObjectByName(name)).toBeUndefined()

      const mesh = floor
        .getObjectByName(name)!
        .children.find((o) => o.userData.fill)!

      assert(mesh instanceof Mesh)

      const points = mesh.geometry.attributes.position

      for (let i = 0; i < points.count; i += 3)
        expect(contains([points.getX(i), points.getZ(i)], site.corners)).toBe(
          true,
        )
    }
  }

  expect(floor.getObjectByName('workbenches')).toBeDefined()
})
