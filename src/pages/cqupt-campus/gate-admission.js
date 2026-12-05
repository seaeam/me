import { approachDistance, exitDistance } from './junction-clearance'
import { standstillGap } from './car-following'

// Traffic already on the road has priority. Estimate when it will clear the
// crossings ahead before adding another car to a movement that needs that space.
export function gateAdmission(road, intersects, carSize) {
  const approaches = new Map()
  const queueLimit = 2 * (2 * carSize[0] + standstillGap)
  let sampledAt

  function sample() {
    approaches.clear()
    for (const o of road) {
      if (o.pose.hidden || o.actor.kind === 'student') continue

      const path = o.pose.road ?? o.actor.path
      const along = o.pose.roadAlong ?? o.pose.distance
      const speed = o.pose.speed

      const queued =
        o.pose.waitingFor || (o.braking && speed < o.actor.cruise / 2)

      const length = 2 * o.size[0] + standstillGap

      for (const gate of path?.junctions ?? []) {
        const gap = gate.distance - along
        const entry = gap - approachDistance(o.size[0])
        const exit = gap + exitDistance(o.size[0])

        if (exit < 0) continue
        if ((queued && entry > length) || (!queued && !(speed > 0))) break
        if (
          o.pose.nextStopAlong != null &&
          gate.distance > o.pose.nextStopAlong
        )
          break

        if (!approaches.has(gate.key)) approaches.set(gate.key, [])

        approaches.get(gate.key).push({
          path,
          gate,
          size: o.size,
          length,
          from: queued ? 0 : Math.max(0, entry / speed),
          until: queued ? Infinity : exit / speed,
        })
        if (queued && gap > 0) break
      }
    }
  }

  return function canEnter(t, time) {
    if (time !== sampledAt) {
      sampledAt = time
      sample()
    }

    const { path, cruise } = t.actor

    for (const gate of path.junctions ?? []) {
      const from = (gate.distance - approachDistance(t.size[0])) / cruise
      const until = (gate.distance + exitDistance(t.size[0])) / cruise
      const changes = []

      for (const other of approaches.get(gate.key) ?? []) {
        if (
          from >= other.until ||
          until <= other.from ||
          !intersects(path, gate, t.size, other)
        )
          continue

        changes.push([Math.max(from, other.from), other.length])
        changes.push([Math.min(until, other.until), -other.length])
      }

      // A departure frees its space before an arrival at the same instant.
      changes.sort(([a, da], [b, db]) => a - b || da - db)

      let length = 0

      for (const [, change] of changes) {
        length += change
        if (length >= queueLimit) return false
      }
    }

    // Another gate can dispatch on this same tick. Include this car in its
    // forecast once the controller has placed it on the road.
    sampledAt = undefined

    return true
  }
}
