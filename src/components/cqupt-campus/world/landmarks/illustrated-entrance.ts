import type { Coordinate } from '../../kernel/geo-types'
import type { Doorway } from '../../sim/traffic/visit-types'
import type { CampusBuilding, Elevation } from '../../kernel/model-types'
import { contains } from '../../kernel/footprint'

// Where the street survey supplies no visit, open a single illustrative door
// onto the lowest accessible apron. Share its exact plane with the cutaway.
export function illustratedEntrance(
  place: CampusBuilding,
  elevation: Elevation,
): Doorway | undefined {
  const { rings } = place
  const ring = rings[0]

  let best,
    score = Infinity

  for (let edge = 1; edge < ring.length; edge++) {
    if (place.courtyardFront && edge !== place.courtyardFront) continue

    const a = ring[edge - 1],
      b = ring[edge]

    const len = Math.hypot(b[0] - a[0], b[1] - a[1])

    if (len < 2.8) continue

    const u: Coordinate = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]

    for (const fraction of [0.5, 0.33, 0.67]) {
      const pos = len * fraction

      if (pos < 1.2 || len - pos < 1.2) continue

      const door: Coordinate = [a[0] + pos * u[0], a[1] + pos * u[1]]
      const n: Coordinate = [-u[1], u[0]]

      if (!contains([door[0] + 0.15 * n[0], door[1] + 0.15 * n[1]], ring)) {
        n[0] *= -1
        n[1] *= -1
      }

      const local = (side: number, depth: number): Coordinate => [
        door[0] + side * u[0] + depth * n[0],
        door[1] + side * u[1] + depth * n[1],
      ]

      if (
        ![-0.75, 0.75].every(
          (side) =>
            [0.5, 1.6].every(
              (d) =>
                contains(local(side, d), ring) &&
                !rings.slice(1).some((r) => contains(local(side, d), r)),
            ) && [-1, -4, -5.4].every((d) => !contains(local(side, d), ring)),
        )
      )
        continue

      const run = 4,
        outside = local(0, -run)

      const slope =
        Math.abs(elevation(...outside) - elevation(...local(0, 0.5))) + 1 / len

      if (slope >= score) continue

      score = slope
      best = {
        place,
        edge,
        pos,
        door,
        n,
        u,
        local,
        run,
        gate: run,
        outside,
        seat: local(0, 2.8),
        chairHeading: Math.atan2(u[1], u[0]),
      }
    }
  }

  return best
}
