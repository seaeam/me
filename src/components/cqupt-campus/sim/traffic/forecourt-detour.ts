import type { Coordinate } from '../../kernel/geo-types'
import type { ClearWalk, CrossesRoad, Footstep } from './visit-types'
import type { TrafficPath, TrafficPoint } from './traffic-types'
import { forecourtPassage } from './forecourt-passage'
import { CampusPath as Path } from './campus-path'

function walkablePath(
  points: Coordinate[],
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
  canStep: Footstep,
) {
  if (points.slice(1).some((p, i) => crossesRoad(points[i], p))) return null

  const path = new Path(points, 0.28)
  const steps = Math.ceil(path.length / 0.24)

  let previous = points[0]

  for (let i = 1; i <= steps; i++) {
    const p = path.at((path.length * i) / steps)

    const point: Coordinate = [p.x, p.y]

    if (
      !clear(p.x, p.y) ||
      crossesRoad(previous, point) ||
      !canStep({ ...p, speed: 1.3 })
    )
      return null

    previous = point
  }

  return path
}

// Rejoin the same approach beyond an obstruction. Sample the complete turn
// before committing, then check each footstep against the moving crowd.
export function forecourtDetour(
  start: TrafficPoint,
  route: TrafficPath & { threshold: number },
  distance: number,
  exiting: boolean,
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
  canStep: Footstep,
) {
  const direction = exiting ? -1 : 1
  const limit = route.threshold - 0.5

  if (distance > limit) return null

  const targets: { point: Coordinate; rejoin: number }[] = []

  // Another walker may be standing on the first rejoin point. Look beyond
  // them along the same route without cutting across the road or the facade.
  for (const advance of [3.2, 6.4, 9.6]) {
    const rejoin = Math.min(limit, Math.max(0, distance + direction * advance))

    if (Math.abs(rejoin - distance) < 0.75) return null

    const end = route.at(rejoin)

    targets.push({ point: [end.x, end.y], rejoin })

    const heading = Math.atan2(end.y - start.y, end.x - start.x)

    const nx = -Math.sin(heading),
      ny = Math.cos(heading)

    for (const offset of [1.25, -1.25, 2.1, -2.1]) {
      const points: Coordinate[] = [
        [start.x, start.y],
        [start.x + nx * offset, start.y + ny * offset],
        [end.x + nx * offset, end.y + ny * offset],
        [end.x, end.y],
      ]

      if (exiting && rejoin === 0 && Math.abs(offset) === 1.25)
        targets.push({ point: points[2], rejoin })

      let path = walkablePath(points, clear, crossesRoad, canStep)

      // The footway junction has width. When its centre is occupied, join
      // from the free side after walking all the way there.
      if (!path && exiting && rejoin === 0 && Math.abs(offset) === 1.25)
        path = walkablePath(points.slice(0, -1), clear, crossesRoad, canStep)

      if (path) return { path, rejoin, along: 0 }
    }

    if (exiting && rejoin === 0) {
      // The nearest clear edge of a footway may face the approaching walker.
      // Allow the same 1.25 m joining space around the occupied centre.
      for (const turn of [
        0,
        Math.PI / 4,
        -Math.PI / 4,
        (Math.PI * 3) / 4,
        (-Math.PI * 3) / 4,
        Math.PI,
      ]) {
        const angle = heading + turn

        targets.push({
          point: [
            end.x - 1.25 * Math.cos(angle),
            end.y - 1.25 * Math.sin(angle),
          ],
          rejoin,
        })
      }
    }
    if (rejoin === 0 || rejoin === limit) break
  }

  return forecourtPassage(start, targets, clear, crossesRoad, canStep)
}
