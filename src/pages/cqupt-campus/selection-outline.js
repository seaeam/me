import { LINE } from '../post/components/factory-yard/vendor/yard/theme'
import { Box3 } from 'three'
import {
  selectionLine,
  corners,
  drawSegments,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'

export function selectionOutline(ground) {
  const line = selectionLine()
  const bounds = new Box3()
  let key = ''

  function boundsOf(item) {
    if (item.worldBounds) return bounds.copy(item.worldBounds)

    item.group.updateWorldMatrix(true, false)
    if (item.place.box && item.top != null) {
      const { minX, minY, maxX, maxY } = item.place.box

      bounds.min.set(minX, item.base ?? ground(minX, minY), minY)
      bounds.max.set(maxX, item.top, maxY)
    } else bounds.setFromObject(item.group)

    return bounds
  }

  return {
    line,
    boundsOf,
    update(item) {
      line.visible = Boolean(item && !item.pose?.hidden)
      if (!item) return null

      boundsOf(item)

      const x = bounds.min.x - 0.8,
        z = bounds.min.z - 0.8

      const width = bounds.max.x + 0.8 - x,
        depth = bounds.max.z + 0.8 - z

      const y =
        item.footHeight ??
        (item.building
          ? item.building.base + (item.layer?.position.y ?? 0)
          : bounds.min.y)

      const next = [width.toFixed(1), depth.toFixed(1)]
      const points = corners(width, depth)

      // On a hillside lift only the uphill tips out of the terrain. A cutaway
      // visitor's corners stay at the height of their own floor or tread.
      if (!item.building)
        for (let i = 0; i < points.length; i += 3) {
          const height = Math.max(
            0,
            ground(x + points[i], z + points[i + 2]) - y,
          )

          points[i + 1] = height
          next.push(height.toFixed(2))
        }
      if (next.join('|') !== key) {
        key = next.join('|')
        drawSegments(line, points)
      }

      line.position.set(x, y + 0.06, z)

      return bounds
    },
  }
}

export function setOutline(item, owners, active) {
  if (!item) return

  const base = active ? LINE.live : LINE.line
  const material = item.clipMaterial ? item.clipMaterial(base) : base

  function visit(node) {
    const owner = owners.get(node)

    if (owner && owner !== item) return
    // A building selection outlines its floors. Desks and shelves keep their ink.
    if (item.shell && node.name === 'inside') return
    if (node.isLineSegments2 && node.userData.line === 'line')
      node.material = material

    node.children.forEach(visit)
  }

  visit(item.group)
}
