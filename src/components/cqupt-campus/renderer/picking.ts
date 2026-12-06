import type { Object3D, Raycaster, Vector3 } from 'three'

type Owner<Item> = Item | { resolve: (point: Vector3) => Item | null }

// Hidden floors and inactive body details cannot cover a visible surface.
// Include unowned walls and trees so they can occlude whatever is behind.
export function visibleHit<
  Item extends string | { place?: { mobile?: boolean } },
>(
  ray: Pick<Raycaster, 'intersectObjects'>,
  roots: Object3D[],
  owners: ReadonlyMap<Object3D, Owner<Item>>,
  inside?: (x: number, z: number) => boolean,
): Item | null {
  const surfaces: Object3D[] = []

  function collect(node: Object3D) {
    if (!node.visible) return
    if (
      'isMesh' in node &&
      node.isMesh &&
      !('isLineSegments2' in node && node.isLineSegments2)
    )
      surfaces.push(node)

    for (const child of node.children) collect(child)
  }

  for (const root of roots) collect(root)

  for (const { object, point } of ray.intersectObjects(surfaces, false)) {
    let node: Object3D | null = object,
      owner: Owner<Item> | undefined

    while (node?.visible) {
      owner ??= owners.get(node)
      node = node.parent
    }
    if (node) continue
    if (owner && typeof owner === 'object' && 'resolve' in owner)
      return owner.resolve(point)
    if (
      owner &&
      typeof owner === 'object' &&
      owner.place?.mobile &&
      inside &&
      !inside(point.x, point.z)
    )
      continue

    return owner ?? null
  }

  return null
}
