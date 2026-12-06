import type { Coordinate } from '../kernel/geo-types'
import type { CampusBuilding, Elevation } from '../kernel/model-types'
import { routeGeometry } from './route-geometry'
import { BUS_LEN } from '@/pages/post/components/factory-yard/vendor/yard/models/vehicle-spec'
import { roadAlignment } from '../sim/traffic/road-alignment'
import {
  selectionLine,
  drawSegments,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/selection'

const samePoint = (a: Coordinate | undefined, b: Coordinate | undefined) =>
  a && b && a[0] === b[0] && a[1] === b[1]

// Consecutive stop links share their last and first road vertices. A stop pin
// snapped onto a side street can introduce a short out-and-back at a junction.
function connectedRuns(paths: readonly Coordinate[][]) {
  const runs: Coordinate[][] = []
  let road: Coordinate[] | undefined

  for (const vertices of paths) {
    if (vertices.length < 2) continue
    if (!road || !samePoint(road.at(-1), vertices[0])) {
      road = [...vertices]
      runs.push(road)
      continue
    }

    let i = 1
    let spur = 0

    while (i < road.length && samePoint(road.at(-1 - i), vertices[i])) {
      const a = vertices[i - 1],
        b = vertices[i]

      spur += Math.hypot(b[0] - a[0], b[1] - a[1])
      i++
    }

    if (
      spur &&
      (spur > BUS_LEN || i === road.length || i === vertices.length)
    ) {
      // Both directions serve this spur. The map has no surveyed turning
      // circle, so draw the two lanes separately up to the last known point.
      road = [...vertices]
      runs.push(road)
    } else {
      road.length -= i - 1
      road.push(...vertices.slice(i))
    }
  }

  return runs
}

export function shuttleRouteLayer(
  elevation: Elevation,
  buildings: readonly CampusBuilding[] = [],
) {
  const line = selectionLine()

  return {
    line,
    show(paths: readonly Coordinate[][]) {
      const points = []

      for (const road of connectedRuns(paths)) {
        const { lane: path } = roadAlignment(road, 0, buildings)

        if (!path) continue

        const route = routeGeometry({ path }, false, elevation)

        for (const value of route?.points ?? []) points.push(value)
      }

      line.visible = points.length > 0
      if (line.visible) drawSegments(line, points)
    },
  }
}
