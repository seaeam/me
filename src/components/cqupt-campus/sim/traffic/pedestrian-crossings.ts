import type { Coordinate } from '../../kernel/geo-types'
import type { CampusRoad } from '../../kernel/model-types'
import { roadWidth, segmentDistance } from '../../kernel/footprint'

export function pedestrianCrossings(roads: readonly CampusRoad[]) {
  const edges = roads
    .filter(({ use }) =>
      ['residential', 'service', 'unclassified', 'secondary'].includes(
        use ?? '',
      ),
    )
    .flatMap(({ points, use }) =>
      points.slice(1).map((d, i) => {
        const c = points[i]
        const radius = roadWidth(use) / 2

        return {
          c,
          d,
          radius,
          x0: Math.min(c[0], d[0]) - radius,
          x1: Math.max(c[0], d[0]) + radius,
          y0: Math.min(c[1], d[1]) - radius,
          y1: Math.max(c[1], d[1]) + radius,
        }
      }),
    )

  const side = (a: Coordinate, b: Coordinate, p: Coordinate) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

  // Leave the kerb clear for crossing pedestrians and the overhang of turning buses.
  function canStand(x: number, y: number) {
    const setback = 1.5

    return !edges.some(
      ({ c, d, radius, x0, x1, y0, y1 }) =>
        x >= x0 - setback &&
        x <= x1 + setback &&
        y >= y0 - setback &&
        y <= y1 + setback &&
        segmentDistance(x, y, c, d) < radius + setback,
    )
  }

  // A diagonal shortcut can start in the near lane without ever crossing
  // the centreline. Mapped footpaths still cross at their normal junctions.
  const blocksApproach = (a: Coordinate, b: Coordinate) =>
    edges.some(({ c, d, radius, x0, x1, y0, y1 }) => {
      if (
        Math.max(a[0], b[0]) < x0 ||
        Math.min(a[0], b[0]) > x1 ||
        Math.max(a[1], b[1]) < y0 ||
        Math.min(a[1], b[1]) > y1
      )
        return false

      return (
        (side(a, b, c) * side(a, b, d) < 0 &&
          side(c, d, a) * side(c, d, b) < 0) ||
        segmentDistance(...a, c, d) < radius ||
        segmentDistance(...b, c, d) < radius ||
        segmentDistance(...c, a, b) < radius ||
        segmentDistance(...d, a, b) < radius
      )
    })

  // Footways are mapped to the centreline at a junction. Continue straight
  // across the second lane to the pavement before turning toward a building.
  function farKerb(tip: Coordinate, previous: Coordinate): Coordinate[] {
    const dx = tip[0] - previous[0],
      dy = tip[1] - previous[1]

    const run = Math.hypot(dx, dy)

    if (!run) return []

    for (const { c, d, radius, x0, x1, y0, y1 } of edges) {
      if (
        tip[0] < x0 ||
        tip[0] > x1 ||
        tip[1] < y0 ||
        tip[1] > y1 ||
        segmentDistance(...tip, c, d) > 0.5
      )
        continue

      const vx = d[0] - c[0],
        vy = d[1] - c[1]

      const length = Math.hypot(vx, vy)

      if (!length) continue

      const across = (dy * vx - dx * vy) / (run * length)

      if (Math.abs(across) < Math.SQRT1_2) continue

      const width = (radius + 0.85) / Math.abs(across)

      return [[tip[0] + (dx * width) / run, tip[1] + (dy * width) / run]]
    }

    return []
  }

  function footpathPoints({ use, points }: Pick<CampusRoad, 'use' | 'points'>) {
    if (!['footway', 'path'].includes(use ?? '')) return points

    return [
      ...farKerb(points[0], points[1]),
      ...points,
      ...farKerb(points[points.length - 1], points[points.length - 2]),
    ]
  }

  return { blocksApproach, canStand, footpathPoints }
}
