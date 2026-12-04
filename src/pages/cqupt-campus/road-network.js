import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { occupies } from './clearance'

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

function outgoingLane(nodes, extend) {
  const points = nodes.map((n) => n.point)
  const centre = new Path(points, 5)
  const overrun = extend ? 10 : 0
  const junctions = []
  let along = 0

  for (let i = 1; i < nodes.length - 1; i++) {
    if (nodes[i].links.size < 3) continue

    const point = points[i]

    let best = Infinity,
      nearest = along

    for (let d = along; d <= centre.length; d += 2) {
      const at = centre.at(d),
        error = Math.hypot(at.x - point[0], at.y - point[1])

      if (error < best) {
        best = error
        nearest = d
      } else if (best < 6 && error > best + 2) break
    }

    along = nearest
    junctions.push({ key: point.join(','), distance: along + overrun })
  }

  return {
    junctions,
    closed: false,
    length: centre.length + 2 * overrun,
    at(d) {
      const p = centre.at(d - overrun)

      return {
        ...p,
        x: p.x - 1.45 * Math.sin(p.h),
        y: p.y + 1.45 * Math.cos(p.h),
      }
    },
  }
}

// Adjacent mapped ways share their surveyed vertices. Drop edges without
// vehicle clearance before choosing trips; a blocked edge cannot be a shortcut.
export function campusDrives(roads, buildings, boundary) {
  const nodes = new Map()

  const node = (p) => {
    const key = p.join(',')

    if (!nodes.has(key)) nodes.set(key, { point: p, links: new Map() })

    return nodes.get(key)
  }

  let metres = 0

  for (const { use, points } of roads) {
    if (!['residential', 'unclassified', 'service'].includes(use)) continue

    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        length = distance(a, b)

      if (length < 0.1) continue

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

  for (let i = 0; i < terminals.length; i++) {
    const a = terminals[i],
      previous = shortestPaths(a)

    for (const b of terminals.slice(i + 1)) {
      if (!previous.has(b) || distance(a.point, b.point) < 45) continue

      const via = [b]

      while (via[0] !== a) via.unshift(previous.get(via[0]))
      paths.push(
        outgoingLane(via, Boolean(boundary)),
        outgoingLane(via.reverse(), Boolean(boundary)),
      )
    }
  }

  return { paths, metres }
}
