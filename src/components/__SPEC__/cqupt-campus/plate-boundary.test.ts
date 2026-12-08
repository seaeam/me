import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from 'three'
import { expect, it } from 'vitest'
import { visibleHit } from '@/components/cqupt-campus/renderer/picking'

const boundary: Coordinate[] = [
  [0, 0],
  [40, 0],
  [40, 40],
  [21, 40],
  [21, 15],
  [16, 15],
  [16, 40],
  [0, 40],
  [0, 0],
]

it('车头越过凹形校界后只允许点中仍在图内的车尾', async () => {
  const { contains } = await import('@/components/cqupt-campus/kernel/model')

  const group = new Group(),
    material = new MeshBasicMaterial()

  const mesh = new Mesh(new BoxGeometry(5, 1.5, 2), material)

  group.position.set(16.5, 1, 20)
  group.add(mesh)
  group.updateMatrixWorld(true)

  const vehicle = { group, place: { mobile: true } }
  const owners = new Map([[group, vehicle]])
  const inside = (x: number, z: number) => contains([x, z], boundary)

  const hit = (x: number) =>
    visibleHit(
      new Raycaster(new Vector3(x, 8, 20), new Vector3(0, -1, 0)),
      [group],
      owners,
      inside,
    )

  expect(hit(15.5)).toBe(vehicle)
  expect(hit(18)).toBeNull()
  mesh.geometry.dispose()
  material.dispose()
})

it('车辆中心出界后保留尾部，凹口和反向进场也遵循同一条边', async () => {
  const { plateBoundary } =
    await import('@/components/cqupt-campus/kernel/plate-boundary')

  const plate = plateBoundary(boundary)

  for (const h of [0, Math.PI]) {
    const at = (x: number, y: number) => plate.touches({ x, y, h }, 2.5, 0.8)

    expect(at(17, 20)).toBe(true)
    expect(at(-2, 5)).toBe(true)
    expect(at(-2.6, 5)).toBe(false)
    expect(at(10, -1)).toBe(false)
    expect(at(19, 8)).toBe(true)
  }

  expect(plate.touches({ x: 18.5, y: 28, h: Math.PI / 2 }, 2.5, 0.8)).toBe(
    false,
  )
  plate.dispose()
})
