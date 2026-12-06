import type { Coordinate } from '../../kernel/geo-types'
import type { ClearWalk, CrossesRoad, Doorway } from './visit-types'
import { CampusPath as Path } from './campus-path'

// Walk parallel to the two walls at a corner, with room for the shoulders
// past either face. The footprint may wind in either direction.
function outsideCorners(wall: Coordinate[]): Coordinate[] {
  const area = wall.reduce((sum, a, i) => {
    const b = wall[(i + 1) % wall.length]

    return sum + a[0] * b[1] - b[0] * a[1]
  }, 0)

  const normals = wall.map((a, i) => {
    const b = wall[(i + 1) % wall.length]

    const dx = b[0] - a[0],
      dy = b[1] - a[1]

    const scale = Math.sign(area) / (Math.hypot(dx, dy) || 1)

    return [dy * scale, -dx * scale]
  })

  return wall.map((corner, i) => {
    const a = normals[(i + wall.length - 1) % wall.length],
      b = normals[i]

    const miter = 1.35 / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1])

    return [
      corner[0] + miter * (a[0] + b[0]),
      corner[1] + miter * (a[1] + b[1]),
    ]
  })
}

const cornerCache = new WeakMap<
  Doorway,
  {
    clear: ClearWalk
    crossesRoad: CrossesRoad
    corners: Coordinate[]
    links: Map<number, boolean>
  }
>()

function frontageGraph(
  visit: Doorway,
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
) {
  const cached = cornerCache.get(visit)

  if (cached?.clear === clear && cached.crossesRoad === crossesRoad)
    return cached

  const frontages = [visit.place, ...(visit.adjoining ?? [])]
  const corners: Coordinate[] = []

  for (const building of frontages) {
    for (const point of outsideCorners(building.rings[0].slice(0, -1))) {
      if (
        !corners.some(
          (p) => Math.hypot(p[0] - point[0], p[1] - point[1]) < 0.45,
        )
      )
        corners.push(point)
    }
  }

  const graph = { corners, clear, crossesRoad, links: new Map() }

  cornerCache.set(visit, graph)

  return graph
}

export function forecourtApproach(
  start: Coordinate,
  visit: Doorway,
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
) {
  const outside = visit.outside

  const lateral =
    (start[0] - visit.door[0]) * visit.u[0] +
    (start[1] - visit.door[1]) * visit.u[1]

  const direct = [
    [start, outside],
    [start, visit.local(lateral, -visit.run), outside],
  ]

  function walkable(points: Coordinate[]) {
    if (points.slice(1).some((to, i) => crossesRoad(points[i], to)))
      return false

    const path = new Path(points, 0.15)

    for (let d = 0; d < path.length; d += 0.5) {
      const p = path.at(d)

      if (!clear(p.x, p.y)) return false
    }

    return clear(...points[points.length - 1])
  }

  const straight = direct.find(walkable)

  if (straight) return straight

  // Adjoining wings may share a wall. Search the visible outside corners of
  // both footprints; the shortest walk can then go around the whole wing.
  const graph = frontageGraph(visit, clear, crossesRoad)
  const points = [start, outside, ...graph.corners]

  function connected(i: number, j: number) {
    if (!i) return walkable([start, points[j]])

    const key = Math.min(i, j) * points.length + Math.max(i, j)

    if (!graph.links.has(key))
      graph.links.set(key, walkable([points[i], points[j]]))

    return graph.links.get(key)
  }

  const costs = points.map(() => Infinity)
  const parents = points.map(() => -1)
  const seen = new Set()

  costs[0] = 0

  for (;;) {
    let nearest = -1

    for (let i = 0; i < points.length; i++)
      if (
        !seen.has(i) &&
        Number.isFinite(costs[i]) &&
        (nearest < 0 || costs[i] < costs[nearest])
      )
        nearest = i

    if (nearest < 0) return null
    if (nearest === 1) break

    seen.add(nearest)

    const from = points[nearest]

    for (let i = 1; i < points.length; i++) {
      if (seen.has(i)) continue

      const to = points[i]
      const cost = costs[nearest] + Math.hypot(to[0] - from[0], to[1] - from[1])

      if (cost >= costs[i] || !connected(nearest, i)) continue

      costs[i] = cost
      parents[i] = nearest
    }
  }

  const route = [outside]

  for (let i = parents[1]; i >= 0; i = parents[i]) route.unshift(points[i])

  return walkable(route) ? route : null
}
