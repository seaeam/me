import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import {
  selectionLine,
  drawSegments,
  routeGeometry,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'

// Keep each surveyed station approach, including a turn back along the same
// street. Yard measures the dashes once along the whole connected run.
function connectedRuns(paths) {
  const runs = []
  let run, previous

  for (const vertices of paths) {
    const leg = new Path(vertices, 0.01)

    if (!leg.length) continue
    if (
      !previous ||
      previous[0] !== vertices[0][0] ||
      previous[1] !== vertices[0][1]
    ) {
      const legs = []

      run = {
        legs,
        length: 0,
        at(distance) {
          const part = legs.find(({ end }) => distance <= end) ?? legs.at(-1)

          return part.leg.at(distance - part.start)
        },
      }
      runs.push(run)
    }

    const start = run.length

    run.length += leg.length
    run.legs.push({ leg, start, end: run.length })
    previous = vertices.at(-1)
  }

  return runs
}

export function shuttleRouteLayer(elevation) {
  const line = selectionLine()

  return {
    line,
    show(paths) {
      const points = []

      for (const path of connectedRuns(paths)) {
        const route = routeGeometry({ path }, false, elevation)

        for (const value of route.points) points.push(value)
      }

      line.visible = points.length > 0
      if (line.visible) drawSegments(line, points)
    },
  }
}
