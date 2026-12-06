import type { Coordinate } from '../../kernel/geo-types'
import type { Doorway, CrossesRoad } from './visit-types'
import { CampusPath as Path } from './campus-path'

// Merge into the entrance lane on the forecourt before reaching the steps.
export function doorwayPath(
  approach: Coordinate[],
  visit: Doorway,
  outsideClear?: CrossesRoad,
) {
  const lane = 0.74

  const foot = visit.local(lane, -visit.run - 0.65)
  const approachPoints = approach.slice(0, -1)
  // A walker coming across the opposite file turns on the forecourt, before
  // reaching the narrow foot of the steps. Someone approaching from the
  // nearer side can then enter the same file without meeting them head-on.
  const previous = approachPoints.at(-1)

  if (outsideClear && previous) {
    const dx = previous[0] - foot[0],
      dy = previous[1] - foot[1]

    const span = Math.hypot(dx, dy)
    const across = dx * visit.u[0] + dy * visit.u[1]

    if (span > 2 && across < -0.6 * span) {
      const ahead = Math.min(3.6, span)

      const from: Coordinate = [
        foot[0] + (dx * ahead) / span,
        foot[1] + (dy * ahead) / span,
      ]

      const merge = visit.local(lane, -visit.run - 2.55)

      if (outsideClear(from, merge) && outsideClear(merge, foot)) {
        if (span > ahead + 0.05) approachPoints.push(from)

        approachPoints.push(merge)
      }
    }
  }

  const path = new Path([...approachPoints, foot, visit.local(lane, 1)], 0.14)

  return Object.assign(path, {
    entrance: visit,
    threshold: path.nearest(...visit.local(lane, 0)),
  })
}
