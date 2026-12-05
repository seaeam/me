// A visible wall, hillside or tree occludes everything behind it. An occupant
// has its own selection even when its enclosing room also has a card.
export function visibleHit(ray, objects, owners, inside) {
  for (const { object, point } of ray.intersectObjects(objects, true)) {
    if (!object.isMesh || object.isLineSegments2) continue

    let node = object,
      owner = null

    while (node && node.visible) {
      owner ??= owners.get(node)
      node = node.parent
    }
    if (node) continue
    if (owner?.place?.mobile && inside && !inside(point.x, point.z)) continue

    return owner?.resolve ? owner.resolve(point) : (owner ?? null)
  }

  return null
}
