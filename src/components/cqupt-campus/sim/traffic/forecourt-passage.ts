import type { Coordinate } from '../../kernel/geo-types'
import type { ClearWalk, CrossesRoad, Footstep } from './visit-types'
import type { TrafficPoint } from './traffic-types'
import { CampusPath as Path } from './campus-path'

const step = 0.65

const neighbours = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
]

interface Cell {
  i: number
  j: number
  point: Coordinate
  cost: number
  score: number
  parent: Cell | null
}

const gap = (a: Coordinate, b: Coordinate) =>
  Math.hypot(a[0] - b[0], a[1] - b[1])

// In a crowded forecourt the clear side can change halfway along the walk.
// Search only the strip between the walker and the next few points on their
// own approach. All candidates exclude walls, traffic lanes and occupied feet.
export function forecourtPassage(
  start: TrafficPoint,
  targets: { point: Coordinate; rejoin: number }[],
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
  canStep: Footstep,
) {
  const origin: Coordinate = [start.x, start.y]

  const open = (x: number, y: number, h: number) =>
    clear(x, y) && canStep({ x, y, h, speed: 1.3 })

  const goals = targets.filter(({ point }) =>
    open(
      point[0],
      point[1],
      Math.atan2(point[1] - start.y, point[0] - start.x),
    ),
  )

  if (!goals.length) return null

  function canWalk(a: Coordinate, b: Coordinate) {
    if (crossesRoad(a, b)) return false

    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      h = Math.atan2(dy, dx)

    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.18))

    for (let i = 1; i <= count; i++)
      if (!open(a[0] + (dx * i) / count, a[1] + (dy * i) / count, h))
        return false

    return true
  }

  const xs = [start.x, ...goals.map((g) => g.point[0])],
    ys = [start.y, ...goals.map((g) => g.point[1])]

  const minX = Math.min(...xs) - 2.6,
    maxX = Math.max(...xs) + 2.6

  const minY = Math.min(...ys) - 2.6,
    maxY = Math.max(...ys) + 2.6

  const remaining = (point: Coordinate) =>
    Math.min(...goals.map((g) => gap(g.point, point)))

  const frontier: Cell[] = [
    {
      i: 0,
      j: 0,
      point: origin,
      cost: 0,
      score: remaining(origin),
      parent: null,
    },
  ]

  const costs = new Map([['0,0', 0]])

  while (frontier.length) {
    frontier.sort((a, b) => b.score - a.score)

    const current = frontier.pop()!

    if (current.cost > (costs.get(current.i + ',' + current.j) ?? Infinity))
      continue

    for (const goal of goals) {
      if (
        gap(current.point, goal.point) > 1.3 ||
        !canWalk(current.point, goal.point)
      )
        continue

      const points = [goal.point]

      for (let node: Cell | null = current; node; node = node.parent)
        points.push(node.point)

      const path = new Path(points.reverse(), 0)

      if (path.length > 0.01) return { path, rejoin: goal.rejoin, along: 0 }
    }

    for (const [di, dj] of neighbours) {
      const i = current.i + di,
        j = current.j + dj

      const point: Coordinate = [start.x + i * step, start.y + j * step]

      if (
        point[0] < minX ||
        point[0] > maxX ||
        point[1] < minY ||
        point[1] > maxY
      )
        continue

      const key = i + ',' + j,
        cost = current.cost + step * Math.hypot(di, dj)

      if (
        cost >= (costs.get(key) ?? Infinity) - 1e-8 ||
        !canWalk(current.point, point)
      )
        continue

      costs.set(key, cost)
      frontier.push({
        i,
        j,
        point,
        cost,
        score: cost + remaining(point),
        parent: current,
      })
    }
  }

  return null
}
