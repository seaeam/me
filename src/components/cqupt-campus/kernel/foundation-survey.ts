import type { Coordinate } from './geo-types'
import type { CampusBuilding, Elevation, TerrainVertex } from './model-types'
import { contains } from './footprint'
import { grid } from './terrain'

// Intersect a footprint edge with the three families of edges in the DEM
// mesh. Within each resulting interval the hillside is a single plane.
function edgeProfile(
  a: Coordinate,
  b: Coordinate,
  elevation: Elevation,
  step: number,
): TerrainVertex[] {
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

export function surveyFoundation(
  place: Pick<CampusBuilding, 'box' | 'rings'>,
  elevation: Elevation,
) {
  const { box, rings } = place

  const step = elevation.stepFor?.(box) ?? grid.step

  const profiles = rings.flatMap((ring) =>
    ring.slice(1).map((b, i) => edgeProfile(ring[i], b, elevation, step)),
  )

  let high = Math.max(...profiles.flatMap((points) => points.map((p) => p[2])))

  const start = (v: number, origin: number) =>
    origin + Math.ceil((v - origin) / step) * step

  for (let x = start(box.minX, grid.x); x <= box.maxX; x += step)
    for (let y = start(box.minY, grid.y); y <= box.maxY; y += step)
      if (
        contains([x, y], rings[0]) &&
        !rings.slice(1).some((ring) => contains([x, y], ring))
      )
        high = Math.max(high, elevation(x, y))

  return { base: high + 0.24, profiles }
}
