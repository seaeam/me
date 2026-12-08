// @vitest-environment jsdom
import type { RoomBuilding } from '@/components/cqupt-campus/world/buildings/interior-layout-types'
import assert from 'node:assert/strict'
import { type Object3D, Mesh, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'

function readingRoom(ring: [number, number][]): RoomBuilding {
  return {
    base: 0,
    levels: 1,
    roof: 3,
    place: {
      id: 'reading-room',
      kind: 'building',
      height: 3,
      heightSource: 'illustrated',
      rings: [ring],
      box: { minX: 0, minY: 0, maxX: 6.2, maxY: 6 },
      center: [3.1, 3],
    },
  }
}

configure({ colors: {}, locale: 'zh', present() {} })

it('阅览桌两侧各有两个朝向桌面的座位，书架前和桌子两端可以通行', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const footprint: [number, number][] = [
    [0, 0],
    [6.2, 0],
    [6.2, 6],
    [0, 6],
    [0, 0],
  ]

  const { furniture, seats } = roomInterior(
    readingRoom(footprint),
    'reading',
    null,
    undefined,
  )

  expect(seats).toHaveLength(4)
  furniture.updateMatrixWorld(true)

  const meshes: Object3D[] = []

  furniture.traverse((o) => {
    if (o instanceof Mesh && o.userData.fill) meshes.push(o)
  })

  function height(x: number, y: number) {
    const ray = new Raycaster(new Vector3(x, 4, y), new Vector3(0, -1, 0))

    return ray.intersectObjects(meshes, false)[0]?.point.y ?? 0
  }

  const towards = seats.filter(([, , h]) => Math.sin(h) > 0)

  expect(towards).toHaveLength(2)
  for (const [x, y, h] of seats) {
    expect(height(x, y)).toBeCloseTo(0.45)
    expect(height(x, y + Math.sin(h) * 0.68)).toBeGreaterThan(0.7)
  }

  const front = towards[0][1]

  for (let x = 1; x < 5; x += 0.2)
    for (let offset = 0.25; offset < 1.25; offset += 0.1)
      expect(height(x, front - offset)).toBe(0)

  for (const x of [1, 5.1])
    for (let y = front; y < front + 2; y += 0.2) expect(height(x, y)).toBe(0)
})

it('阅览桌的四个座位各有一本伸手可及的书', async () => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const ring: [number, number][] = [
    [0, 0],
    [6.2, 0],
    [6.2, 6],
    [0, 6],
    [0, 0],
  ]

  const layout = roomInterior(readingRoom(ring), 'reading', null, undefined)
  const desks = layout.furniture.getObjectByName('reading-desks')!

  desks.updateWorldMatrix(true, true)
  for (const [x, y, h] of layout.seats) {
    const ray = new Raycaster(
      new Vector3(x + Math.cos(h) * 0.68, 3, y + Math.sin(h) * 0.68),
      new Vector3(0, -1, 0),
    )

    const surface = ray
      .intersectObject(desks, true)
      .find((hit) => hit.object.userData.fill)!

    expect(surface.point.y).toBeGreaterThan(0.77)
  }
})

it('读者翻动的单页绕桌上书脊转动，离开座位时书仍在桌上', async () => {
  const { visitFixture } = await import('./visit-fixture')

  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { positionOccupant } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const { place } = visitFixture({ name: '老图书馆' })
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const p = b.section.visitors.find(
    (r) => r.floor === 1 && r.deskTask === 'turningPages' && !r.excursion,
  )!

  let first
  const angles = new Set()

  for (let t = 10; t < 15; t += 0.1) {
    positionOccupant(p, b, t, 10)

    const page = p.layer.getObjectByName('turning-page')!

    expect(page).toBeDefined()
    if (!page.visible) continue

    const spine = page.getWorldPosition(new Vector3())

    if (first) expect(spine.distanceTo(first)).toBeCloseTo(0)

    first = spine
    angles.add(Math.round(page.rotation.z * 10))
  }

  expect(angles.size).toBeGreaterThan(8)
  positionOccupant(p, b, 31, 10)
  expect(p.layer.getObjectByName('turning-page')!.visible).toBe(false)
})
