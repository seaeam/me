import { simulationStartHour } from './teaching-day'

function arrivingAtStop(a, b, elapsed, step) {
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

function leavingStop(a, b, fraction, step) {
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

// Physics owns whole ticks. The display follows one tick behind so a slow
// simulation and a fast screen share the same positions, gait and heading.
export function motionFrames(sample) {
  const step = 0.05

  let index = -1,
    previous,
    current,
    phase

  return {
    at(time, civil = simulationStartHour + time / 15, restore) {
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

      const k = Math.max(0, Math.min(1, time / step - index))

      return current.map((b, j) => {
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
            b.distance > 0 &&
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
          h: a.h + Math.atan2(Math.sin(angle), Math.cos(angle)) * k,
        }

        if (a.speed != null && b.speed != null) {
          p.acceleration = (b.speed - a.speed) / step
          p.speed = a.speed + (b.speed - a.speed) * k
        }

        if (a.distance != null && b.distance != null) {
          const lap = b.route?.closed ? b.route.length : 0
          let travel = b.distance - a.distance

          // On the tick crossing the start line the counter wraps while
          // the actor keeps moving a fraction of a metre along the track.
          if (lap && Math.abs(travel) > lap / 2)
            travel -= Math.sign(travel) * lap

          if (Math.abs(travel) < 5) {
            const at = a.distance + travel * k
            const laps = lap ? Math.floor(at / lap) : 0

            p.distance = at - laps * lap
            if (lap && a.lap != null) p.lap = a.lap + laps
            if (a.roadAlong != null)
              p.roadAlong = a.roadAlong + (p.distance - a.distance)
          }
        }
        if (a.altitude != null && b.altitude != null)
          p.altitude = a.altitude + (b.altitude - a.altitude) * k
        if (b.atStopNumber && b.atStopNumber === a.atStopNumber)
          p.atStop = a.atStop + (b.atStop - a.atStop) * k

        return p
      })
    },
  }
}
