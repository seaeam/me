import type { Coordinate } from '../../kernel/geo-types'
import type { CampusRoad, CampusBuilding } from '../../kernel/model-types'
import type { Junction, Road } from './traffic-types'

export { campusExit } from './campus-exit'

import { occupies } from '../../kernel/clearance'
import { roadAlignment } from './road-alignment'

interface Node {
  point: Coordinate
  links: Map<Node, number>
}

const distance = (a: Coordinate, b: Coordinate) =>
  Math.hypot(a[0] - b[0], a[1] - b[1])

function reachesEdge(p: Coordinate, ring?: Coordinate[]) {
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

function shortestPaths(start: Node) {
  const costs = new Map([[start, 0]]),
    previous = new Map<Node, Node>(),
    queue = new Set([start])

  while (queue.size) {
    let u: Node | undefined

    for (const n of queue)
      if (!u || (costs.get(n) ?? Infinity) < (costs.get(u) ?? Infinity)) u = n

    if (!u) break

    queue.delete(u)
    for (const [v, metres] of u.links) {
      const cost = (costs.get(u) ?? Infinity) + metres

      if (cost >= (costs.get(v) ?? Infinity)) continue

      costs.set(v, cost)
      previous.set(v, u)
      queue.add(v)
    }
  }

  return previous
}

function outgoingLane(
  points: Coordinate[],
  isJunction: (point: Coordinate) => boolean,
  extend: boolean,
  shuttleWalls: readonly CampusBuilding[] | undefined,
  namedEdges: Map<string, string>,
) {
  points = points.filter((p, i) => !i || distance(p, points[i - 1]) > 1e-6)

  const { vertexDistance, lane } = roadAlignment(
    points,
    extend ? 10 : 0,
    shuttleWalls,
  )

  const junctions: Junction[] = [],
    conflicts: Junction[] = []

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

    const gate: Junction = {
      key: point.join(','),
      entry,
      movement: entry + '>' + after.join(','),
      distance: lane!.distanceAt(position),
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
        from: lane!.distanceAt(vertexDistance(i - 1)),
        to: lane!.distanceAt(vertexDistance(i)),
      })
  }

  return {
    ...lane!,
    junctions,
    conflicts,
    streets,
    passingOffset: shuttleWalls ? undefined : -2.9,
  }
}

// Adjacent mapped ways share their surveyed vertices. Drop edges without
// vehicle clearance before choosing trips; a blocked edge cannot be a shortcut.
export function campusDrives(
  roads: CampusRoad[],
  buildings: CampusBuilding[],
  boundary?: Coordinate[],
) {
  const nodes = new Map<string, Node>()
  const namedEdges = new Map<string, string>()

  const node = (p: Coordinate) => {
    const key = p.join(',')

    if (!nodes.has(key)) nodes.set(key, { point: p, links: new Map() })

    return nodes.get(key)!
  }

  let metres = 0

  for (const { use, points, name } of roads) {
    if (!['residential', 'unclassified', 'service'].includes(use ?? ''))
      continue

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
        const p: Coordinate = [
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

  const lane = (points: Coordinate[], shuttle = false) =>
    outgoingLane(
      points,
      (p) => (nodes.get(p.join(','))?.links.size ?? 0) >= 3,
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

      while (via[0] !== a) via.unshift(previous.get(via[0])!)

      const points = via.map((node) => node.point)

      paths.push(lane(points), lane(points.reverse()))
    }
  }

  return { paths, metres, lane, accessPoints: terminals.map((n) => n.point) }
}

// A long coach can swing into the opposing lane as it leaves a turn.
// Only that approach needs the extra setback. Other arms keep their own line.
export function protectCoachTurns(
  paths: readonly Road[],
  coaches: readonly Road[],
) {
  const exits = new Map<string, number[]>()

  for (const road of coaches) {
    for (const gate of road.junctions ?? []) {
      const exit = gate.movement?.split('>')[1]

      if (!exit) continue

      const before = road.at(Math.max(0, gate.distance - 7))
      const after = road.at(Math.min(road.length, gate.distance + 7))

      if (Math.cos(after.h - before.h) < 0.96) {
        const angles = exits.get(gate.key) ?? []

        angles.push(after.h)
        exits.set(gate.key, angles)
      }
    }
  }

  for (const road of [...paths, ...coaches])
    for (const gate of road.junctions ?? []) {
      const angles = exits.get(gate.key)

      if (!angles) continue

      // A kerb stop can split the same road into different map edges.
      // Match the physical direction of travel on the two approaches.
      const incoming = road.at(Math.max(0, gate.distance - 7)).h

      if (angles.some((h) => Math.cos(h - incoming) < -0.96))
        gate.opposingCoachTurn = true
    }
}
