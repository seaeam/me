import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { BUS_LEN } from '../post/components/factory-yard/vendor/yard/models/vehicle-spec'
import { trafficLane } from './road-side'
import { occupies } from './clearance'

// A stop snapped onto a straight road can sit just after a junction. Keep its
// station separately so the artificial vertex cannot shorten the turning arc.
function corners(points) {
  const distinct = points.filter(
    (p, i) =>
      !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-6,
  )

  return distinct.filter((b, i) => {
    const a = distinct[i - 1],
      c = distinct[i + 1]

    if (!a || !c) return true

    const x = b[0] - a[0],
      y = b[1] - a[1],
      u = c[0] - b[0],
      v = c[1] - b[1]

    return Math.abs(Math.atan2(x * v - y * u, x * u + y * v)) > 0.0001
  })
}

export function roadAlignment(points, overrun, shuttleWalls) {
  // Keep the driven radius on ordinary corners. Near a wall, a longer arc
  // brings the overhanging nose and tail around without clipping its facade.
  const turningRadius = (point) =>
    shuttleWalls.some((wall) => occupies(point, wall, BUS_LEN))
      ? BUS_LEN * 0.75
      : 5

  const centre = shuttleWalls
    ? new Path(corners(points), turningRadius)
    : new Path(points, 5)

  const clearance = 1.65
  const reach = BUS_LEN / 2 + clearance

  function clear(x, y, heading) {
    const dx = Math.cos(heading),
      dy = Math.sin(heading)

    return !shuttleWalls.some((b) => {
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

      return false
    })
  }

  const lane = centre.length
    ? trafficLane(centre, overrun, shuttleWalls && clear)
    : null

  return { centre, lane }
}
