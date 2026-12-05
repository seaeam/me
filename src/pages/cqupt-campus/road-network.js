import { contains } from './footprint'
import { occupies } from './clearance'
import { roadAlignment } from './road-alignment'

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

function reachesEdge(p, ring) {
  if (!ring) return false

  return ring.slice(1).some((b, i) => {
    const a = ring[i],
      dx = b[0] - a[0],
      dy = b[1] - a[1]

    const t = Math.max(
      0,
      Math.min(
        1,
        ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1),
      ),
    )

    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) < 2.5
  })
}

function shortestPaths(start) {
  const costs = new Map([[start, 0]]),
    previous = new Map(),
    queue = new Set([start])

  while (queue.size) {
    let u

    for (const n of queue) if (!u || costs.get(n) < costs.get(u)) u = n

    queue.delete(u)
    for (const [v, metres] of u.links) {
      const cost = costs.get(u) + metres

      if (cost >= (costs.get(v) ?? Infinity)) continue

      costs.set(v, cost)
      previous.set(v, u)
      queue.add(v)
    }
  }

  return previous
}

function outgoingLane(points, isJunction, extend, shuttleWalls, namedEdges) {
  points = points.filter((p, i) => !i || distance(p, points[i - 1]) > 1e-6)

  const { vertexDistance, lane } = roadAlignment(
    points,
    extend ? 10 : 0,
    shuttleWalls,
  )

  const junctions = [],
    conflicts = []

  for (let i = 1; i < points.length - 1; i++) {
    const point = points[i]

    const junction = isJunction(point)

    const before = points[i - 1],
      after = points[i + 1]

    const into = Math.atan2(point[1] - before[1], point[0] - before[0])
    const out = Math.atan2(after[1] - point[1], after[0] - point[0])

    // Check road bends as well as intersections: a long turning vehicle
    // can sweep into the opposite lane even without a side road.
    if (!junction && Math.cos(out - into) > Math.cos(Math.PI / 36)) continue

    const position = vertexDistance(i)
    const entry = before.join(',')

    const gate = {
      key: point.join(','),
      entry,
      movement: entry + '>' + after.join(','),
      distance: lane.distanceAt(position),
    }

    if (junction) junctions.push(gate)
    else gate.bend = true

    conflicts.push(gate)
  }

  const streets = []

  for (let i = 1; i < points.length; i++) {
    const name = namedEdges.get(points[i - 1] + '>' + points[i])

    if (name)
      streets.push({
        name,
        from: lane.distanceAt(vertexDistance(i - 1)),
        to: lane.distanceAt(vertexDistance(i)),
      })
  }

  return { ...lane, junctions, conflicts, streets }
}

// Adjacent mapped ways share their surveyed vertices. Drop edges without
// vehicle clearance before choosing trips; a blocked edge cannot be a shortcut.
export function campusDrives(roads, buildings, boundary) {
  const nodes = new Map()
  const namedEdges = new Map()

  const node = (p) => {
    const key = p.join(',')

    if (!nodes.has(key)) nodes.set(key, { point: p, links: new Map() })

    return nodes.get(key)
  }

  let metres = 0

  for (const { use, points, name } of roads) {
    if (!['residential', 'unclassified', 'service'].includes(use)) continue

    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        length = distance(a, b)

      if (length < 0.1) continue
      if (name) {
        namedEdges.set(a + '>' + b, name)
        namedEdges.set(b + '>' + a, name)
      }

      const nearby = buildings.filter(
        ({ box }) =>
          box &&
          Math.min(a[0], b[0]) - 5 < box.maxX &&
          Math.max(a[0], b[0]) + 5 > box.minX &&
          Math.min(a[1], b[1]) - 5 < box.maxY &&
          Math.max(a[1], b[1]) + 5 > box.minY,
      )

      const steps = Math.ceil(length / 2)
      let free = true

      for (let j = 0; nearby.length && j <= steps; j++) {
        const p = [
          a[0] + ((b[0] - a[0]) * j) / steps,
          a[1] + ((b[1] - a[1]) * j) / steps,
        ]

        if (nearby.some((wall) => occupies(p, wall, 4.4))) {
          free = false
          break
        }
      }

      if (!free) continue

      const from = node(a),
        to = node(b)

      if (from.links.has(to)) continue

      from.links.set(to, length)
      to.links.set(from, length)
      metres += length
    }
  }

  const terminals = [...nodes.values()].filter((n) =>
    boundary ? reachesEdge(n.point, boundary) : n.links.size === 1,
  )

  const paths = []

  const lane = (points, shuttle = false) =>
    outgoingLane(
      points,
      (p) => nodes.get(p.join(','))?.links.size >= 3,
      Boolean(boundary),
      shuttle ? buildings : undefined,
      namedEdges,
    )

  for (let i = 0; i < terminals.length; i++) {
    const a = terminals[i],
      previous = shortestPaths(a)

    for (const b of terminals.slice(i + 1)) {
      if (!previous.has(b) || distance(a.point, b.point) < 45) continue

      const via = [b]

      while (via[0] !== a) via.unshift(previous.get(via[0]))

      const points = via.map((node) => node.point)

      paths.push(lane(points), lane(points.reverse()))
    }
  }

  return { paths, metres, lane }
}

// Through lanes and their pavements extend beyond the displayed campus.
// Place the destination at the last point on the campus side of that crossing.
export function campusExit(lane, boundary, monuments = []) {
  let along = lane.length
  let p = lane.at(along)

  while (boundary && along > 0 && !contains([p.x, p.y], boundary)) {
    along = Math.max(0, along - 0.25)
    p = lane.at(along)
  }

  const gate = monuments.find(
    (m) => Math.hypot(m.center[0] - p.x, m.center[1] - p.y) <= 20,
  )

  const dx = Math.cos(p.h),
    dy = Math.sin(p.h)

  const side =
    Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '东' : '西') : dy > 0 ? '南' : '北'

  return {
    destination: gate?.name ?? '向' + side + '出校园',
    destinationAlong: along,
  }
}
