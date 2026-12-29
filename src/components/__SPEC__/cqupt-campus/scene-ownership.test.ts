import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { expect, expectTypeOf, it } from 'vitest'
import { visibleHit } from '@/components/cqupt-campus/renderer/picking'
import type {
  CampusWorld,
  WorldItem,
} from '@/components/cqupt-campus/renderer/scene-types'

it('射线经地形解析到实际场地后，调用方取得原场地对象及其类型', () => {
  const geometry = new BoxGeometry(),
    material = new MeshBasicMaterial()

  const surface = new Mesh(geometry, material)
  const field = { place: { mobile: false }, courts: 3 }
  const ray = new Raycaster(new Vector3(0, 0, 4), new Vector3(0, 0, -1))
  const owners = new Map([[surface, { resolve: () => field }]])
  const hit = visibleHit<typeof field>(ray, [surface], owners)

  expectTypeOf<
    ReturnType<CampusWorld['hit']>
  >().toEqualTypeOf<WorldItem | null>()
  expect(hit).toBe(field)
  expect(hit?.courts).toBe(3)
  geometry.dispose()
  material.dispose()
})
