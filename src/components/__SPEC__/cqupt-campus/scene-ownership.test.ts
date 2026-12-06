import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { expect, expectTypeOf, it } from 'vitest'
import { plateBoundary } from '@/components/cqupt-campus/kernel/plate-boundary'
import { visibleHit } from '@/components/cqupt-campus/renderer/picking'
import type {
  CampusWorld,
  WorldItem,
} from '@/components/cqupt-campus/renderer/scene-types'

it('校园边界缓存保留各自的线宽与填色材质，拆除场景只释放派生材质', () => {
  const boundary = plateBoundary([
    [0, 0],
    [2, 0],
    [2, 2],
    [0, 2],
    [0, 0],
  ])

  const stroke = new LineMaterial({ linewidth: 2.4 }),
    fill = new MeshBasicMaterial()

  const outline = boundary.material(stroke),
    surface = boundary.material(fill)

  expectTypeOf(outline).toEqualTypeOf<LineMaterial>()
  expectTypeOf(surface).toEqualTypeOf<MeshBasicMaterial>()
  expect(outline.linewidth).toBe(stroke.linewidth)
  expect(boundary.material(stroke)).toBe(outline)
  expect(surface.color).toBe(fill.color)

  let copies = 0,
    originals = 0

  for (const material of [outline, surface])
    material.addEventListener('dispose', () => copies++)

  for (const material of [stroke, fill])
    material.addEventListener('dispose', () => originals++)

  boundary.dispose()
  expect(copies).toBe(2)
  expect(originals).toBe(0)
  stroke.dispose()
  fill.dispose()
})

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
