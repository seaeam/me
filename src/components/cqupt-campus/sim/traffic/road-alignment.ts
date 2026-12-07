import type { Coordinate } from '../../kernel/geo-types'
import type { CampusBuilding } from '../../kernel/model-types'
import { CampusPath as Path } from './campus-path'
import { BUS_LEN } from '@/pages/post/components/factory-yard/vendor/yard/models/vehicle-spec'
import { trafficLane } from '../../kernel/road-side'
import { nearbyFootprints } from '../../kernel/footprint'
import { occupies } from '../../kernel/clearance'

// A stop snapped onto a straight road can sit just after a junction. Keep its
// station separately so the artificial vertex cannot shorten the turning arc.
function cornerIndices(points: Coordinate[]) {
  const distinct = points
    .map((_, i) => i)
    .filter(
      (i) =>
        !i ||
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1],
        ) > 1e-6,
    )

  return distinct.filter((index, i) => {
    const b = points[index],
      a = points[distinct[i - 1]],
      c = points[distinct[i + 1]]

    if (!a || !c) return true

    const x = b[0] - a[0],
      y = b[1] - a[1],
      u = c[0] - b[0],
      v = c[1] - b[1]

    return Math.abs(Math.atan2(x * v - y * u, x * u + y * v)) > 0.0001
  })
}

export function roadAlignment(
  points: Coordinate[],
  overrun: number,
  shuttleWalls?: readonly CampusBuilding[],
) {
  const wallsAt = shuttleWalls && nearbyFootprints(shuttleWalls, BUS_LEN)

  // Keep the driven radius on ordinary corners. Near a wall, a longer arc
  // brings the overhanging nose and tail around without clipping its facade.
  const turningRadius = (point: number[]) =>
    wallsAt?.(point[0], point[1]).some((wall) => occupies(point, wall, BUS_LEN))
      ? BUS_LEN * 0.75
      : 5

  const indices = shuttleWalls && cornerIndices(points)

  const centre = indices
    ? new Path(
        indices.map((i) => points[i]),
        turningRadius,
      )
    : new Path(points, 5)

  const clearance = 1.65
  const reach = BUS_LEN / 2 + clearance

  function clear(x: number, y: number, heading: number) {
    const dx = Math.cos(heading),
      dy = Math.sin(heading)

    return !wallsAt?.(x, y).some((b) => {
      if (
        x < b.box.minX - reach ||
        x > b.box.maxX + reach ||
        y < b.box.minY - reach ||
        y > b.box.maxY + reach
      )
        return false

      for (let sample = -2; sample <= 2; sample++) {
        const offset = (sample * BUS_LEN) / 4

        if (occupies([x + offset * dx, y + offset * dy], b, clearance))
          return true
      }

      // The curbside pavement narrows to 1.7 m from the lane centreline.
      // Leave shoulder room there as well as clearance for the chassis.
      return occupies([x - 1.7 * dy, y + 1.7 * dx], b, 0.56)
    })
  }

  const lane = centre.length
    ? trafficLane(centre, overrun, shuttleWalls && clear)
    : null

  function vertexDistance(index: number) {
    if (!indices) return centre.vertexDistances[index]

    const next = indices.findIndex((i) => i >= index)

    if (indices[next] === index) return centre.vertexDistances[next]

    // A collinear intersection can be inside an adjoining corner's fillet.
    // Project onto this traversal between its two turns, including repeat visits.
    let low = centre.vertexDistances[next - 1],
      high = centre.vertexDistances[next]

    const [x, y] = points[index]

    while (high - low > 0.001) {
      const mid = (low + high) / 2,
        p = centre.at(mid)

      if ((x - p.x) * Math.cos(p.h) + (y - p.y) * Math.sin(p.h) > 0) low = mid
      else high = mid
    }

    return (low + high) / 2
  }

  return { centre, lane, vertexDistance }
}
