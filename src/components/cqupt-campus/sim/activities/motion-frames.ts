import type { CampusPose } from '../traffic/actor-types'
import type { Heading, TrafficPath } from '../traffic/traffic-types'
import { simulationStartHour } from '../teaching-day'

function arrivingAtStop(
  a: CampusPose,
  b: CampusPose,
  elapsed: number,
  step: number,
): CampusPose {
  if (
    b.atStop == null ||
    b.distance == null ||
    a.distance == null ||
    b.roadAlong == null ||
    !a.route
  )
    return a

  // atStop measures the part of this tick already spent at the kerb.
  const moving = Math.max(0, step - b.atStop)

  if (elapsed >= moving) return { ...b, atStop: b.atStop - (step - elapsed) }

  const remaining = 1 - elapsed / moving
  const metres = (b.distance - a.distance) * remaining ** 2
  const distance = b.distance - metres

  return {
    ...a,
    ...a.route.at(distance),
    distance,
    roadAlong: b.roadAlong - metres,
    speed: a.speed * remaining,
    acceleration: -a.speed / moving,
  }
}

function leavingStop(
  a: CampusPose,
  b: CampusPose,
  fraction: number,
  step: number,
): CampusPose {
  if (a.atStop == null || b.distance == null || b.roadAlong == null || !b.route)
    return a

  // The first metres of a service leg use constant acceleration from rest.
  // Only part of this tick may have elapsed since the doors closed.
  const moving = Math.min(step, (2 * b.distance) / b.speed)
  const elapsed = moving - (1 - fraction) * step

  if (elapsed <= 0) return { ...a, atStop: a.atStop + fraction * step }

  const progress = elapsed / moving
  const distance = b.distance * progress ** 2

  return {
    ...b,
    ...b.route.at(distance),
    distance,
    roadAlong: b.roadAlong - b.distance + distance,
    speed: b.speed * progress,
    acceleration: b.speed / moving,
  }
}

function shortAngle(angle: number) {
  return Math.atan2(Math.sin(angle), Math.cos(angle))
}

interface BendSamples {
  path: TrafficPath
  start: number
  end: number
  from: Heading
  to: Heading
}

// Keep the controller's sideways movement while following the bend between
// the two physics samples. The body and its guide then turn at the same point.
function followBend(
  p: CampusPose,
  path: TrafficPath,
  a: CampusPose,
  b: CampusPose,
  k: number,
  bends: (BendSamples | undefined)[],
  index: number,
) {
  if (a.distance == null || b.distance == null || p.distance == null) return

  let samples = bends[index]

  if (
    samples?.path !== path ||
    samples.start !== a.distance ||
    samples.end !== b.distance
  ) {
    const from =
      samples?.path === path && samples.end === a.distance
        ? samples.to
        : path.at(a.distance)

    samples = {
      path,
      start: a.distance,
      end: b.distance,
      from,
      to: path.at(b.distance),
    }
    bends[index] = samples
  }

  const { from, to } = samples
  const at = path.at(p.distance)

  p.x = at.x + (1 - k) * (a.x - from.x) + k * (b.x - to.x)
  p.y = at.y + (1 - k) * (a.y - from.y) + k * (b.y - to.y)

  if (
    Number.isFinite(at.h) &&
    Number.isFinite(from.h) &&
    Number.isFinite(to.h)
  ) {
    const facing = a.h - from.h

    p.h = at.h + facing + k * shortAngle(b.h - to.h - facing)
  }
}

// Physics owns whole ticks. The display follows one tick behind so a slow
// simulation and a fast screen share the same positions, gait and heading.
export function motionFrames(
  sample: (time: number, civil: number, restore?: boolean) => CampusPose[],
  paths: (TrafficPath | null | undefined)[] = [],
) {
  const step = 0.05
  const bends: (BendSamples | undefined)[] = []

  let index = -1,
    previous: CampusPose[] = [],
    current: CampusPose[] | undefined,
    phase = NaN

  function advance(time: number, civil: number, restore?: boolean) {
    const clockOffset = civil - time / 15
    const i = Math.floor(time / step + 1e-8)

    if (restore || !current || Math.abs(clockOffset - phase) > 0.002) {
      current = sample(time, civil, restore)
      previous = current
      index = i
    }

    phase = clockOffset
    while (index < i) {
      previous = current
      index++

      const t = index * step

      current = sample(t, civil + (t - time) / 15)
    }

    return current
  }

  return {
    advance,
    at(
      time: number,
      civil = simulationStartHour + time / 15,
      restore?: boolean,
    ) {
      const poses = advance(time, civil, restore)
      const k = Math.max(0, Math.min(1, time / step - index))

      return poses.map((b, j) => {
        const a = previous[j]

        // A handoff, arrival or disappearance belongs to its displayed tick.
        // Keep discrete state with the earlier pose until the frame reaches it.
        if (k >= 1) return b
        if (
          a === b ||
          a.hidden ||
          b.hidden ||
          a.carrier !== b.carrier ||
          Math.hypot(b.x - a.x, b.y - a.y) > 4
        )
          return a
        if (a.route !== b.route) {
          if (
            a.atStopNumber &&
            a.road &&
            a.road === b.road &&
            b.route &&
            (b.distance ?? 0) > 0 &&
            b.speed > 0
          )
            return leavingStop(a, b, k, step)

          return a
        }
        if (b.atStopNumber && !a.atStopNumber && a.route && a.speed > 0)
          return arrivingAtStop(a, b, k * step, step)

        const angle = b.h - a.h

        const p = {
          ...a,
          x: a.x + (b.x - a.x) * k,
          y: a.y + (b.y - a.y) * k,
          h: a.h + shortAngle(angle) * k,
        }

        if (a.speed != null && b.speed != null) {
          p.acceleration = (b.speed - a.speed) / step
          p.speed = a.speed + (b.speed - a.speed) * k
        }

        if (a.distance != null && b.distance != null) {
          const path = 'route' in a ? a.route : paths[j]
          const lap = path?.closed ? path.length : 0
          let travel = b.distance - a.distance

          // On the tick crossing the start line the counter wraps while
          // the actor keeps moving a fraction of a metre along the track.
          if (lap && Math.abs(travel) > lap / 2)
            travel -= Math.sign(travel) * lap

          if (Math.abs(travel) < 5) {
            const at = a.distance + travel * k
            const laps = lap ? Math.floor(at / lap) : 0

            p.distance = at - laps * lap
            if (path?.at && travel && angle && a.returning === b.returning)
              followBend(p, path, a, b, k, bends, j)
            if (lap && a.lap != null) p.lap = a.lap + laps
            if (a.roadAlong != null)
              p.roadAlong = a.roadAlong + (p.distance - a.distance)
          }
        }
        if (a.bend != null && b.bend != null)
          p.bend = a.bend + (b.bend - a.bend) * k
        if (a.altitude != null && b.altitude != null)
          p.altitude = a.altitude + (b.altitude - a.altitude) * k
        if (
          b.atStopNumber &&
          b.atStopNumber === a.atStopNumber &&
          a.atStop != null &&
          b.atStop != null
        )
          p.atStop = a.atStop + (b.atStop - a.atStop) * k

        return p
      })
    },
  }
}
