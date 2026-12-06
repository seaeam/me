import type { Coordinate } from '../kernel/geo-types'
import type { CampusRoad } from '../kernel/model-types'
import type { Heading } from '../sim/traffic/traffic-types'
import { CampusPath as Path } from '../sim/traffic/campus-path'
import { roadWidth } from '../kernel/footprint'
import { pedestrianCrossings } from '../sim/traffic/pedestrian-crossings'
import { path } from '../kernel/projection'

type Ground = (p: Coordinate) => Coordinate
interface Crossing {
  station: number
  h: number
  hit: Coordinate
}

function paintLine(
  road: Path,
  from: number,
  to: number,
  offset: number,
  ground: Ground,
) {
  const steps = Math.ceil((to - from) / 2)

  return Array.from({ length: steps + 1 }, (_, i) => {
    const { x, y, h } = road.at(from + ((to - from) * i) / steps)

    return ground([x - offset * Math.sin(h), y + offset * Math.cos(h)])
  })
}

function crossingOn(
  a: Coordinate,
  b: Coordinate,
  c: Coordinate,
  d: Coordinate,
): Coordinate | undefined {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]

  const wx = d[0] - c[0],
    wy = d[1] - c[1]

  const det = dx * wy - dy * wx
  const across = det / (Math.hypot(dx, dy) * Math.hypot(wx, wy))

  if (!(Math.abs(across) >= Math.SQRT1_2)) return

  const x = c[0] - a[0],
    y = c[1] - a[1]

  const t = (x * wy - y * wx) / det
  const u = (x * dy - y * dx) / det

  if (t < 0 || t > 1 || u < 0 || u > 1) return

  return [a[0] + t * dx, a[1] + t * dy]
}

function crossingsOn(
  road: Path,
  points: Coordinate[],
  walks: { points: Coordinate[]; path: Path }[],
  radius: number,
) {
  const crossings: Crossing[] = []

  for (const { points: foot, path: walk } of walks)
    for (let i = 1; i < points.length; i++)
      for (let j = 1; j < foot.length; j++) {
        const hit = crossingOn(points[i - 1], points[i], foot[j - 1], foot[j])

        if (!hit) continue

        const station = road.nearest(...hit)

        if (crossings.some((p) => Math.abs(station - p.station) < 3)) continue

        const s = walk.nearest(...hit)
        const before = walk.at(Math.max(0, s - radius * 2))
        const after = walk.at(Math.min(walk.length, s + radius * 2))
        const centre = road.at(station)

        const side = (p: Heading) =>
          (p.y - hit[1]) * Math.cos(centre.h) -
          (p.x - hit[0]) * Math.sin(centre.h)

        // A path that turns back at the centreline never reaches the far kerb.
        const left = side(before),
          right = side(after)

        if (
          left * right >= 0 ||
          Math.min(Math.abs(left), Math.abs(right)) < radius - 0.35
        )
          continue

        const h = Math.atan2(after.y - before.y, after.x - before.x)

        crossings.push({ station, h, hit })
      }

  return crossings
}

function paintCrossing(
  stripes: Coordinate[][],
  gaps: Coordinate[],
  road: Path,
  crossing: Crossing,
  radius: number,
  ground: Ground,
) {
  const { h } = road.at(crossing.station)
  const [x, y] = crossing.hit

  const dx = Math.cos(h),
    dy = Math.sin(h)

  const wx = Math.cos(crossing.h),
    wy = Math.sin(crossing.h)

  const across = wx * -dy + wy * dx
  // Leave the full width of an oblique crossing clear at both kerbs.
  const reach = 2 + radius * Math.abs((wx * dx + wy * dy) / across)

  const start = crossing.station - reach,
    end = crossing.station + reach

  if (gaps.some(([a, b]) => end >= a && start <= b)) return

  gaps.push([start, end])

  const count = Math.floor((2 * radius - 0.5) / 1.1)

  for (let i = 0; i < count; i++) {
    const d = ((i - (count - 1) / 2) * 1.1) / across

    stripes.push(
      [
        [-1.4, -0.26],
        [1.4, -0.26],
        [1.4, 0.26],
        [-1.4, 0.26],
      ].map(([along, side]) =>
        ground([
          x + d * wx + along * dx - side * dy,
          y + d * wy + along * dy + side * dx,
        ]),
      ),
    )
  }
}

// The street graph shares surveyed vertices, including where a way is split.
// An ordinary survey point or the seam between two ways only has two exits.
function junctionRadii(streets: CampusRoad[]) {
  const nodes = new Map<string, { exits: Set<string>; radius: number }>()

  for (const { points, use } of streets) {
    for (const [i, point] of points.entries()) {
      const key = point.join(',')
      const node = nodes.get(key) ?? { exits: new Set(), radius: 0 }

      for (const next of [points[i - 1], points[i + 1]])
        if (next && next.join(',') !== key) node.exits.add(next.join(','))

      node.radius = Math.max(node.radius, roadWidth(use) / 2)
      nodes.set(key, node)
    }
  }

  return new Map(
    [...nodes]
      .filter(([, n]) => n.exits.size >= 3)
      .map(([key, n]) => [key, n.radius + 1.4]),
  )
}

export function roadMarkings(roads: CampusRoad[], ground: Ground) {
  const lines: Coordinate[][] = [],
    stripes: Coordinate[][] = []

  const { footpathPoints } = pedestrianCrossings(roads)

  const walks = roads
    .filter(
      ({ use, points }) =>
        ['footway', 'path'].includes(use ?? '') && points.length >= 2,
    )
    .map((r) => {
      const points = footpathPoints(r)

      return { points, path: new Path(points, 1.2) }
    })

  const streets = roads.filter(({ use }) =>
    ['residential', 'service', 'unclassified', 'secondary'].includes(use ?? ''),
  )

  const junctions = junctionRadii(streets)

  for (const { use, points } of streets) {
    const road = new Path(points, 3)

    if (!road.length) continue

    const radius = roadWidth(use) / 2
    const gaps: Coordinate[] = []

    for (const p of points) {
      const reach = junctions.get(p.join(','))

      if (!reach) continue

      const station = road.nearest(...p)

      gaps.push([station - reach, station + reach])
    }

    for (const crossing of crossingsOn(road, points, walks, radius))
      paintCrossing(stripes, gaps, road, crossing, radius, ground)

    gaps.sort((a, b) => a[0] - b[0])

    let from = 0

    for (const [end, next] of [...gaps, [road.length, road.length]]) {
      const to = Math.min(end, road.length)

      if (to > from) {
        const edge = radius - 0.35

        for (const offset of [-edge, edge])
          lines.push(paintLine(road, from, to, offset, ground))

        for (let d = 1 + 6 * Math.ceil((from - 1) / 6); d + 3 <= to; d += 6)
          lines.push(paintLine(road, d, d + 3, 0, ground))
      }

      from = Math.max(from, next)
    }
  }

  return {
    lines: lines.length ? path(lines, false) : null,
    stripes: stripes.length ? path(stripes) : null,
  }
}
