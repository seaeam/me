import {
  FILL,
  LINE,
} from '@/pages/post/components/factory-yard/vendor/yard/theme'
import {
  BufferGeometry,
  Color,
  Line,
  Material,
  Mesh,
  Object3D,
  Points,
  Sprite,
  Texture,
} from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { frontOffset, halfAxleByKind } from '../models/actor-model'
import type { Boundary } from './scene-types'

export function lineMaterial(key: string): LineMaterial {
  const value: unknown = Reflect.get(LINE, key)

  if (!(value instanceof LineMaterial))
    throw new TypeError('Missing line material ' + key)

  return value
}

export function allLines() {
  return Object.values(LINE).filter(
    (line): line is LineMaterial => line instanceof LineMaterial,
  )
}

export function bumperReach(kind?: string) {
  return kind && Object.hasOwn(frontOffset, kind)
    ? frontOffset[kind as keyof typeof frontOffset]
    : undefined
}

export function axleReach(kind: string) {
  return Object.hasOwn(halfAxleByKind, kind)
    ? halfAxleByKind[kind as keyof typeof halfAxleByKind]
    : undefined
}

export function hasInk(
  material: Material,
): material is Material & { color: Color } {
  return 'color' in material && material.color instanceof Color
}

export function hasFaces(
  node: Object3D,
): node is Mesh | Line | Points | Sprite {
  return (
    node instanceof Mesh ||
    node instanceof Line ||
    node instanceof Points ||
    node instanceof Sprite
  )
}

export function clipSceneMaterial(node: Object3D, boundary: Boundary) {
  if (!hasFaces(node)) return

  function clip(material: Material) {
    return hasInk(material) ? boundary.material(material) : material
  }

  const material: Material | Material[] = node.material

  node.material = Array.isArray(material) ? material.map(clip) : clip(material)
}

export function disposeSceneAssets(scene: Object3D) {
  const geometries = new Set<BufferGeometry>(),
    materials = new Set<Material>()

  scene.traverse((node) => {
    if (!hasFaces(node)) return

    geometries.add(node.geometry)

    const faces: Material | Material[] = node.material

    if (Array.isArray(faces))
      for (const material of faces) materials.add(material)
    else materials.add(faces)
  })
  geometries.forEach((geometry) => geometry.dispose())

  const shared = new Set<unknown>([
    ...Object.values(FILL),
    ...Object.values(LINE),
  ])

  for (const material of materials) {
    if (shared.has(material)) continue
    if ('map' in material && material.map instanceof Texture)
      material.map.dispose()

    material.dispose()
  }

  return materials
}
