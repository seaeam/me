import { bounds, segmentDistance } from './footprint'
import { walkingClearance } from './clearance'
import { halfDoor } from './residence-porch'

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

export function forecourtStanding(doors, crossings) {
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

  return (x, y) => crossings.canStand(x, y) && clearLanding(x, y, 0.34)
}

// When a venue is closed, wait beside the walk. Test the entire short leg
// before moving, including when a new arrival needs the occupied pavement.
export function forecourtWait(
  arrival,
  clear,
  crossings,
  canStand = crossings.canStand,
  variation = 0.5,
) {
  let position = arrival,
    target,
    distance = 0,
    retry = 0,
    passage,
    elapsed = 0,
    finished

  const duration = 9 + 5 * variation
  const phone = variation < 0.5

  function resting() {
    return {
      ...position,
      activity: 'arrived',
      waiting: true,
      speed: 0,
      detail: phone ? 'checkingPhone' : 'waterBreak',
      gestureTime: elapsed % (phone ? 4 : 3.5),
      opacity: Math.min(1, duration - elapsed),
    }
  }

  const at = (from, d, h) => ({
    ...arrival,
    x: from.x + d * Math.cos(h),
    y: from.y + d * Math.sin(h),
    h,
  })

  function freeSpot(from, headings, canStep, pass) {
    let fallback
    const needsRoom = !canStand(from.x, from.y)

    const usable = (p) => {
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

      const fromPoint = [from.x, from.y]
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
            : directions.map((a) => a + arrival.h)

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
