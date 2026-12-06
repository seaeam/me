import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField, CampusBuilding } from '../../kernel/model-types'
import type { Doorway } from '../traffic/visit-types'
import type { ShelterRoute } from './sports-types'
import { doorwayPath } from '../traffic/doorway-path'
import { occupies } from '../../kernel/clearance'
import { contains } from '../../kernel/model'
import { venueKind } from '../../data/venues'
import { CampusPath as Path } from '../traffic/campus-path'

const distance = (a: Coordinate, b: Coordinate) =>
  Math.hypot(a[0] - b[0], a[1] - b[1])

// Choose illustrative meeting points outside the residence. A visibility
// graph around building corners keeps the walk off walls and out of the pool.
export function shelterWalk(
  field: CampusField,
  buildings: CampusBuilding[],
  fieldObstacles: Parameters<typeof occupies>[1][],
  entrances: ReadonlyMap<string, Doorway | undefined> = new Map(),
) {
  const centre = field.center ?? field.frame[0]

  const dorms = buildings
    .filter((b) => venueKind(b) === 'dorm')
    .sort((a, b) => distance(a.center, centre) - distance(b.center, centre))
    .slice(0, 3)

  if (!dorms.length) return null

  const reach = Math.max(...dorms.map((b) => distance(b.center, centre))) + 115

  const obstacles = [...buildings, ...fieldObstacles].filter(
    (b) =>
      b.box &&
      b.box.minX <= centre[0] + reach &&
      b.box.maxX >= centre[0] - reach &&
      b.box.minY <= centre[1] + reach &&
      b.box.maxY >= centre[1] - reach,
  )

  function clear(a: Coordinate, b: Coordinate) {
    const nearby = obstacles.filter(
      (o) =>
        o.box.minX <= Math.max(a[0], b[0]) + 1 &&
        o.box.maxX >= Math.min(a[0], b[0]) - 1 &&
        o.box.minY <= Math.max(a[1], b[1]) + 1 &&
        o.box.maxY >= Math.min(a[1], b[1]) - 1,
    )

    if (!nearby.length) return true

    const n = Math.max(1, Math.ceil(distance(a, b) / 1.4))

    for (let i = 0; i <= n; i++) {
      const point: Coordinate = [
        a[0] + ((b[0] - a[0]) * i) / n,
        a[1] + ((b[1] - a[1]) * i) / n,
      ]

      if (nearby.some((o) => occupies(point, o, 1))) return false
    }

    return true
  }

  const corners: Coordinate[] = []

  for (const { box } of obstacles) {
    for (const x of [box.minX - 2, box.maxX + 2])
      for (const y of [box.minY - 2, box.maxY + 2])
        if (clear([x, y], [x, y])) corners.push([x, y])
  }

  const links = new Map<number, boolean>()

  function connected(i: number, j: number) {
    const key = Math.min(i, j) * corners.length + Math.max(i, j)

    if (!links.has(key)) links.set(key, clear(corners[i], corners[j]))

    return links.get(key)
  }

  return function walk(start: Coordinate, seed: number): ShelterRoute | null {
    const destinations = new Map<
      Coordinate,
      { dorm: CampusBuilding; entrance?: Doorway }
    >()

    const f = 0.12 + 0.76 * ((seed * 0.61803398875) % 1)

    for (const dorm of dorms) {
      const entrance = entrances.get(dorm.id)

      if (entrance) {
        destinations.set(entrance.outside, { dorm, entrance })
        continue
      }

      const wall = dorm.rings[0]

      for (let i = 1; i < wall.length; i++) {
        const a = wall[i - 1],
          b = wall[i]

        const length = distance(a, b)

        if (length < 4) continue

        const dx = b[0] - a[0],
          dy = b[1] - a[1]

        const x = a[0] + f * dx,
          y = a[1] + f * dy

        const nx = -dy / length,
          ny = dx / length

        const offset = contains([x + 0.1 * nx, y + 0.1 * ny], wall) ? -1.4 : 1.4
        const end: Coordinate = [x + offset * nx, y + offset * ny]

        if (clear(end, end)) destinations.set(end, { dorm })
      }
    }

    const doors = [...destinations.keys()].sort(
      (a, b) => distance(start, a) - distance(start, b),
    )

    let goal = doors.find((end) => clear(start, end))
    let bestCost = goal ? distance(start, goal) : Infinity
    let tail = -1

    const costs = corners.map((c) =>
      clear(start, c) ? distance(start, c) : Infinity,
    )

    const parents = corners.map(() => -1),
      seen = new Set()

    while (seen.size < corners.length) {
      let best = -1

      for (let i = 0; i < corners.length; i++)
        if (
          !seen.has(i) &&
          Number.isFinite(costs[i]) &&
          (best < 0 || costs[i] < costs[best])
        )
          best = i

      if (best < 0 || costs[best] >= bestCost) break

      seen.add(best)
      for (const end of doors) {
        const cost = costs[best] + distance(corners[best], end)

        if (cost < bestCost && clear(corners[best], end)) {
          goal = end
          bestCost = cost
          tail = best
        }
      }

      for (let j = 0; j < corners.length; j++) {
        if (seen.has(j)) continue

        const cost = costs[best] + distance(corners[best], corners[j])

        if (cost < costs[j] && connected(best, j)) {
          costs[j] = cost
          parents[j] = best
        }
      }
    }

    if (!goal) return null

    const points = [goal]

    for (let i = tail; i >= 0; i = parents[i]) points.unshift(corners[i])

    const { dorm, entrance } = destinations.get(goal)!

    const approach = [start, ...points]

    function stairWalk(entrance: Doorway, goal: Coordinate) {
      // Turn onto the inbound lane before reaching the first tread.
      const turn = entrance.local(1.75, -entrance.run - 2.4)

      const lane =
        clear(approach[approach.length - 2], turn) && clear(turn, goal)
          ? [...approach.slice(0, -1), turn, goal]
          : approach

      return doorwayPath(lane, entrance)
    }

    return entrance
      ? Object.assign(stairWalk(entrance, goal), {
          destination: dorm.name,
          forecourt: false as const,
        })
      : Object.assign(new Path(approach, 0.15), {
          destination: dorm.name,
          forecourt: true as const,
        })
  }
}
