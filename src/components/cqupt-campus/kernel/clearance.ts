import type { Ring, Bounds } from './footprint'
import type { TrafficPath } from '../sim/traffic/traffic-types'

interface Obstacle {
  box: Bounds
  rings?: readonly Ring[]
}

import { contains } from './footprint'

export function occupies(
  point: readonly number[],
  building: Obstacle,
  radius = 0,
) {
  const [x, y] = point
  const { box, rings } = building

  if (
    !rings ||
    x < box.minX - radius ||
    x > box.maxX + radius ||
    y < box.minY - radius ||
    y > box.maxY + radius
  )
    return false
  if (
    contains(point, rings[0]) &&
    !rings.slice(1).some((r) => contains(point, r))
  )
    return true

  for (const ring of rings)
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1]

      const u = Math.max(
        0,
        Math.min(
          1,
          ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1),
        ),
      )

      if (
        (x - a[0] - u * dx) ** 2 + (y - a[1] - u * dy) ** 2 <=
        radius * radius
      )
        return true
    }

  return false
}

// Each walker checks the same static walls as the paths are planned and again
// while passing someone. Search the cells touched by the actual body radius.
export function walkingClearance(buildings: readonly Obstacle[]) {
  const columns = new Map<number, Map<number, Obstacle[]>>()
  const cell = (metres: number) => Math.floor(metres / 32)

  for (const building of buildings) {
    if (!building.rings) continue

    const { minX, minY, maxX, maxY } = building.box

    for (let i = cell(minX); i <= cell(maxX); i++) {
      if (!columns.has(i)) columns.set(i, new Map())

      const column = columns.get(i)!

      for (let j = cell(minY); j <= cell(maxY); j++) {
        if (!column.has(j)) column.set(j, [])

        column.get(j)!.push(building)
      }
    }
  }

  return (x: number, y: number, radius = 0.48) => {
    const point = [x, y]

    for (let i = cell(x - radius); i <= cell(x + radius); i++) {
      const column = columns.get(i)!

      if (!column) continue

      for (let j = cell(y - radius); j <= cell(y + radius); j++)
        if (column.get(j)?.some((b) => occupies(point, b, radius))) return false
    }

    return true
  }
}

// Keep the continuous, collision-free stretches of the original filleted
// path. Slicing by arc length preserves the curvature and heading at corners.
export function clearRuns(
  path: TrafficPath,
  buildings: readonly Obstacle[],
  radius: number,
  clear = walkingClearance(buildings),
) {
  if (!buildings.length) return [path]

  const runs: TrafficPath[] = []
  const step = 2
  const count = Math.ceil(path.length / step)
  let start = null
  let last = 0

  for (let i = 0; i <= count; i++) {
    const s = (path.length * i) / count
    const p = path.at(s)

    const free = clear(p.x, p.y, radius + step / 2)

    if (free && start === null) start = s
    if (start !== null && (!free || i === count)) {
      const end = free ? s : last,
        offset = start

      if (end - offset >= 24)
        runs.push(
          offset === 0 && end === path.length
            ? path
            : {
                length: end - offset,
                closed: false,
                at: (d) => path.at(offset + d),
              },
        )

      start = null
    }

    last = s
  }

  return runs
}
