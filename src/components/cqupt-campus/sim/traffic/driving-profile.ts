import type { TrafficPath } from './traffic-types'

// Speeds are in m/s and distances follow the actual lane, including its offset
// at corners. The lateral acceleration is a simulation comfort setting.
const lateralAcceleration = 1.8
const acceleration = 1.6
const braking = 2.5

// Time lost relative to cruising the same distance when yielding to a stop
// and accelerating back to road speed.
export const stopDelay = (speed: number) =>
  speed / (2 * braking) + speed / (2 * acceleration)

export function drivingProfile(
  path: TrafficPath,
  cruise: number,
  leavingStop = false,
  approachingStop = false,
) {
  const count = Math.max(2, Math.ceil(path.length / 0.4))
  const ds = path.length / count
  const speeds = new Float64Array(count + 1).fill(cruise)
  let heading = path.at(0).h

  for (let i = 1; i <= count; i++) {
    const next = path.at(ds * i).h
    const delta = next - heading
    const turn = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)))

    if (turn > 1e-6) {
      const limit = Math.sqrt((lateralAcceleration * ds) / turn)

      speeds[i - 1] = Math.min(speeds[i - 1], limit)
      speeds[i] = Math.min(speeds[i], limit)
    }

    heading = next
  }

  if (leavingStop) speeds[0] = 0
  if (approachingStop) speeds[count] = 0

  // Propagate stopping distance upstream and acceleration distance downstream.
  // A circuit needs a second pass through the shared end/start of its lane.
  for (let pass = 0; pass < (path.closed ? 2 : 1); pass++) {
    if (path.closed)
      speeds[0] = speeds[count] = Math.min(speeds[0], speeds[count])

    for (let i = count - 1; i >= 0; i--)
      speeds[i] = Math.min(
        speeds[i],
        Math.sqrt(speeds[i + 1] ** 2 + 2 * braking * ds),
      )

    if (path.closed) speeds[count] = speeds[0]

    for (let i = 1; i <= count; i++)
      speeds[i] = Math.min(
        speeds[i],
        Math.sqrt(speeds[i - 1] ** 2 + 2 * acceleration * ds),
      )
  }

  const times = new Float64Array(count + 1)

  for (let i = 0; i < count; i++)
    times[i + 1] = times[i] + (2 * ds) / (speeds[i] + speeds[i + 1])

  return {
    duration: times[count],
    timeAt(distance: number) {
      if (distance <= 0) return 0
      if (distance >= path.length) return times[count]

      const i = Math.min(count - 1, Math.floor(distance / ds))
      const travelled = distance - i * ds

      if (!travelled) return times[i]

      const squared =
        speeds[i] ** 2 +
        ((speeds[i + 1] ** 2 - speeds[i] ** 2) * travelled) / ds

      return (
        times[i] +
        (2 * travelled) / (speeds[i] + Math.sqrt(Math.max(0, squared)))
      )
    },
    at(t: number) {
      if (t <= 0) return { distance: 0, speed: speeds[0] }
      if (t >= times[count])
        return { distance: path.length, speed: speeds[count] }

      let lo = 0,
        hi = count

      while (hi - lo > 1) {
        const mid = Math.floor((hi + lo) / 2)

        if (times[mid] <= t) lo = mid
        else hi = mid
      }

      const elapsed = t - times[lo]

      const speed =
        speeds[lo] +
        ((speeds[hi] - speeds[lo]) * elapsed) / (times[hi] - times[lo])

      return { distance: ds * lo + ((speeds[lo] + speed) * elapsed) / 2, speed }
    },
  }
}
