import type { Traveller } from './actor-types'
import type { Footprint, Junction, Road } from './traffic-types'
import { approachDistance, exitDistance } from './junction-clearance'
import { standstillGap } from './car-following'

// Traffic already on the road has priority. Estimate when it will clear the
// crossings ahead before adding another car to a movement that needs that space.
interface Forecast {
  path: Road
  gate: Junction
  size: Footprint
  length: number
  from: number
  until: number
}

export function gateAdmission(
  road: readonly Traveller[],
  intersects: (
    path: Road,
    gate: Junction,
    size: Footprint,
    other: Forecast,
  ) => boolean | undefined,
  carSize: Footprint,
) {
  const approaches = new Map<string, Forecast[]>()
  const queueLimit = 2 * (2 * carSize[0] + standstillGap)
  let sampledAt: number | undefined

  function sample() {
    approaches.clear()
    for (const o of road) {
      if (o.pose.hidden || o.actor.kind === 'student') continue

      const path = o.pose.road ?? o.actor.path
      const along = o.pose.roadAlong ?? o.pose.distance
      const speed = o.pose.speed
      const timetable = o.pose.timetable

      const elapsed =
        timetable && o.pose.secondsToExit != null
          ? timetable.end - timetable.start - o.pose.secondsToExit
          : 0

      const queued =
        o.pose.waitingFor || (o.braking && speed < (o.actor.cruise ?? 0) / 2)

      const length = 2 * o.size[0] + standstillGap

      if (!path || along == null) continue

      for (const gate of path.junctions ?? []) {
        const gap = gate.distance - along
        const entry = gap - approachDistance(o.size[0], gate)
        const exit = gap + exitDistance(o.size[0])

        if (exit < 0) continue
        if (
          (queued && entry > length) ||
          (!timetable && !queued && !(speed > 0))
        )
          break
        if (
          !timetable &&
          o.pose.nextStopAlong != null &&
          gate.distance > o.pose.nextStopAlong
        )
          break

        if (!approaches.has(gate.key)) approaches.set(gate.key, [])

        // Scheduled vehicles can occupy a crossing after a kerb stop or a
        // tight bend. Their driving profile includes the dwell and restart.
        const arrival = (ahead: number) =>
          timetable ? timetable.timeAt(along + ahead) - elapsed : ahead / speed

        approaches.get(gate.key)!.push({
          path,
          gate,
          size: o.size,
          length,
          from: queued ? 0 : Math.max(0, arrival(entry)),
          until: queued ? Infinity : arrival(exit),
        })
        if (queued && gap > 0) break
      }
    }
  }

  return function canEnter(t: Traveller, time: number) {
    if (time !== sampledAt) {
      sampledAt = time
      sample()
    }

    const { path, cruise } = t.actor

    if (!path || !cruise) return true

    for (const gate of path.junctions ?? []) {
      const from = (gate.distance - approachDistance(t.size[0], gate)) / cruise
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
