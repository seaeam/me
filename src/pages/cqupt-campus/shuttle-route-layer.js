import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import {
  selectionLine,
  drawSegments,
  routeGeometry,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'

export function shuttleRouteLayer(elevation) {
  const line = selectionLine()

  return {
    line,
    show(paths) {
      const points = []

      for (const vertices of paths) {
        const path = new Path(vertices, 0.01)
        const route = routeGeometry({ path }, false, elevation)

        if (route) points.push(...route.points)
      }

      line.visible = points.length > 0
      if (line.visible) drawSegments(line, points)
    },
  }
}
