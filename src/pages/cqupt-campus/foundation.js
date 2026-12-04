import { ShapeUtils, Vector2 } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { contains } from './model'
import { grid } from './terrain'

export function flatFace(part, rings, z, fill) {
  const paths = rings.map((r) =>
    r.slice(0, -1).map(([x, y]) => new Vector2(x, y)),
  )

  const triangles = ShapeUtils.triangulateShape(paths[0], paths.slice(1))
  const points = paths.flat().map((p) => W(p.x, p.y, z))

  for (const [a, b, c] of triangles)
    part.tri(fill, points[a], points[b], points[c])
}

// Intersect a footprint edge with the three families of edges in the DEM
// mesh. Within each resulting interval the hillside is a single plane.
function edgeProfile(a, b, elevation, step) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]

  const cuts = new Set([0, 1])

  for (const [start, delta] of [
    [a[0] - grid.x, dx],
    [a[1] - grid.y, dy],
    [a[0] - grid.x - a[1] + grid.y, dx - dy],
  ]) {
    const end = start + delta
    const lo = Math.floor(Math.min(start, end) / step) + 1
    const hi = Math.ceil(Math.max(start, end) / step)

    for (let k = lo; k < hi; k++) cuts.add((k * step - start) / delta)
  }

  return Array.from(cuts)
    .sort((u, v) => u - v)
    .map((t) => {
      const x = a[0] + dx * t,
        y = a[1] + dy * t

      return [x, y, elevation(x, y)]
    })
}

export function makeFoundation(place, elevation) {
  const { box, rings } = place

  const step = elevation.stepFor?.(box) ?? grid.step

  const profiles = rings.flatMap((ring) =>
    ring.slice(1).map((b, i) => edgeProfile(ring[i], b, elevation, step)),
  )

  let high = Math.max(...profiles.flatMap((points) => points.map((p) => p[2])))

  const start = (v, origin) => origin + Math.ceil((v - origin) / step) * step

  for (let x = start(box.minX, grid.x); x <= box.maxX; x += step)
    for (let y = start(box.minY, grid.y); y <= box.maxY; y += step)
      if (
        contains([x, y], rings[0]) &&
        !rings.slice(1).some((ring) => contains([x, y], ring))
      )
        high = Math.max(high, elevation(x, y))

  const base = high + 0.24
  const p = new Part()

  for (const points of profiles) {
    for (let i = 1; i < points.length; i++) {
      const [x, y, h] = points[i - 1],
        [bx, by, bh] = points[i]

      p.poly('body', [
        W(x, y, h - 0.25),
        W(bx, by, bh - 0.25),
        W(bx, by, base),
        W(x, y, base),
      ])

      // Draw the visible part of each masonry course above the hillside.
      for (let z = base - 0.22; z > Math.min(h, bh); z -= 1.5) {
        const cross = Math.max(0, Math.min(1, (z - h) / (bh - h || 1)))

        const u = h > z ? cross : 0,
          v = bh > z ? cross : 1

        p.seg(
          'detail',
          W(x + (bx - x) * u, y + (by - y) * u, z),
          W(x + (bx - x) * v, y + (by - y) * v, z),
        )
      }
    }

    const [x, y, h] = points[0]

    p.seg('line', W(x, y, h), W(x, y, base))
  }

  return { base, foundation: p.build('foundation') }
}
