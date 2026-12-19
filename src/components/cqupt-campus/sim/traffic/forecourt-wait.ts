import type { Coordinate } from '../../kernel/geo-types'
import type { ClearWalk, CrossesRoad, Doorway, Footstep } from './visit-types'
import type { CampusPose, Stopover } from './actor-types'
import type { Heading } from './traffic-types'
import { bounds, segmentDistance } from '../../kernel/footprint'
import { walkingClearance } from '../../kernel/clearance'
import { halfDoor } from '../../world/landmarks/residence-porch'

const directions = [
  Math.PI / 2,
  -Math.PI / 2,
  2.1,
  -2.1,
  0.85,
  -0.85,
  0.4,
  -0.4,
  0,
]

const reach = 1.85

const yieldDirections = [
  Math.PI / 2,
  Math.PI / 3,
  Math.PI / 4,
  (5 * Math.PI) / 24,
  Math.PI / 6,
].flatMap((angle) => [angle, -angle])

type Crossings = { canStand: ClearWalk; blocksApproach: CrossesRoad }
interface RestTarget {
  from: CampusPose
  h: number
  length: number
}
interface Passage {
  h: number
  halfWidth: number
  from: Coordinate
  to: Coordinate
}

export function forecourtStanding(
  doors: Iterable<Doorway | undefined | null>,
  crossings: Crossings,
) {
  const landings = []

  for (const door of doors) {
    if (!door) continue

    const toe = -door.run - 0.65

    const ring = [
      door.local(-halfDoor, 0),
      door.local(halfDoor, 0),
      door.local(halfDoor, toe),
      door.local(-halfDoor, toe),
      door.local(-halfDoor, 0),
    ]

    landings.push({ rings: [ring], box: bounds(ring) })
  }

  const clearLanding = walkingClearance(landings)

  return (x: number, y: number) =>
    crossings.canStand(x, y) && clearLanding(x, y, 0.34)
}

// When a venue is closed, wait beside the walk. Test the entire short leg
// before moving, including when a new arrival needs the occupied pavement.
export function forecourtWait(
  arrival: CampusPose,
  clear: ClearWalk,
  crossings: Crossings,
  canStand = crossings.canStand,
  variation = 0.5,
  positionDraw = variation,
): Stopover {
  let position = arrival,
    target: RestTarget | undefined,
    distance = 0,
    retry = 0,
    passage: Passage | null | undefined,
    elapsed = 0,
    finished: CampusPose | undefined

  const duration = 9 + 5 * variation
  const phone = variation < 0.42
  const stretch = positionDraw > 0.52 && variation > 0.65
  const first = Math.floor(positionDraw * directions.length)
  const preferred = [...directions.slice(first), ...directions.slice(0, first)]
  const putAway = 4.4 + 3 * variation

  function resting() {
    return {
      ...position,
      activity: 'arrived',
      waiting: true,
      speed: 0,
      detail:
        elapsed < putAway
          ? phone
            ? 'checkingPhone'
            : 'waterBreak'
          : stretch && elapsed < putAway + 3.6
            ? 'shoulderBreak'
            : 'lookingAround',
      h: position.h + 0.5 * Math.sin(Math.max(0, elapsed - putAway) * 1.25),
      gestureTime:
        elapsed < putAway
          ? (elapsed / putAway) * (phone ? 4 : 2.5)
          : elapsed - putAway,
      opacity: Math.min(1, duration - elapsed),
    }
  }

  const at = (from: CampusPose, d: number, h: number) => ({
    ...arrival,
    x: from.x + d * Math.cos(h),
    y: from.y + d * Math.sin(h),
    h,
  })

  function freeSpot(
    from: CampusPose,
    headings: number[],
    canStep: Footstep,
    pass?: Passage | null,
  ) {
    let fallback: RestTarget | undefined
    const needsRoom = !canStand(from.x, from.y)

    const usable = (p: Heading) => {
      if (!canStand(p.x, p.y)) return false
      if (!pass) return true

      // Reserve both shoulder widths across the passing line, including
      // the larger projection of someone standing at an angle to the walker.
      const angle = p.h - pass.h

      const width =
        pass.halfWidth *
        (1 + Math.abs(Math.sin(angle)) + Math.abs(Math.cos(angle)))

      return (
        Math.hypot(p.x - arrival.x, p.y - arrival.y) < 2.65 &&
        segmentDistance(p.x, p.y, pass.from, pass.to) > width
      )
    }

    for (const h of headings) {
      const end = at(from, reach, h)

      if (!pass && !usable(end)) continue

      const fromPoint: Coordinate = [from.x, from.y]
      const samples = pass ? 18 : 9

      for (let i = 1; i <= samples; i++) {
        const step = (reach * i) / samples,
          p = at(from, step, h)

        if (
          !clear(p.x, p.y, 0.34) ||
          !canStep(p) ||
          crossings.blocksApproach(fromPoint, [p.x, p.y])
        )
          break
        if (!usable(p)) continue
        if (i === samples) return { from, h, length: reach }
        // A narrow pavement can admit a shorter step away from the kerb or
        // a passer-by, even when the full leg would cross a boundary.
        if ((needsRoom || pass) && step > (fallback?.length ?? 0))
          fallback = { from, h, length: step }
      }
    }

    return fallback
  }

  return {
    arrival,
    pose: arrival,
    open: () => true,
    yieldPassage(from, next, halfWidth) {
      if (passage || (target && distance < target.length)) return

      const h = Math.atan2(next.y - from.y, next.x - from.x)

      passage = {
        h,
        halfWidth,
        from: [from.x, from.y],
        to: [from.x + 3 * Math.cos(h), from.y + 3 * Math.sin(h)],
      }
    },
    step(dt, leaving, canStep) {
      if (finished && (!leaving || !canStep(position))) return finished
      if (leaving)
        return position === arrival
          ? arrival
          : { ...position, speed: 0, joinedWalk: true }

      elapsed += dt
      if (elapsed >= duration) {
        finished = {
          ...position,
          activity: 'offDuty',
          hidden: true,
          waiting: false,
          speed: 0,
        }

        return finished
      }

      const pass = passage

      passage = null
      if (!target || pass) {
        retry -= dt
        if (retry <= 0) {
          const headings = pass
            ? [
                Math.atan2(arrival.y - position.y, arrival.x - position.x),
                ...yieldDirections.map((a) => pass.h + a),
                ...directions.map((a) => a + position.h),
              ]
            : preferred.map((a) => a + arrival.h)

          const spot = freeSpot(position, headings, canStep, pass)

          if (spot) {
            target = spot
            distance = 0
          } else retry = 0.9
        }
        if (!target) return resting()
      }

      const next = Math.min(target.length, distance + dt),
        p = at(target.from, next, target.h)

      if (!canStep(p) || next === distance) return resting()

      p.speed = (next - distance) / dt
      p.activity = 'walking'
      distance = next
      position = p

      return { ...p, opacity: Math.min(1, duration - elapsed) }
    },
  }
}
