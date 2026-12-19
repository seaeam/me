import type { CampusPose, Traveller } from './actor-types'
import type { Road } from './traffic-types'
import { bodiesMeet } from './traffic-bodies'

export interface LaneChange {
  leader: Traveller
  road: Road
  shift: number
  start: number
  end: number
  ramp: number
}

export function shiftedPose(pass: LaneChange | undefined, pose: CampusPose) {
  if (!pass) return pose

  const at = pose.roadAlong ?? pose.distance

  if (at == null || at <= pass.start || at >= pass.end) return pose

  const along = at - pass.start,
    remaining = pass.end - at

  const u = Math.min(1, along / pass.ramp, remaining / pass.ramp)
  const offset = pass.shift * u * u * (3 - 2 * u)

  const slope =
    (Math.sign(remaining - along) * pass.shift * 6 * u * (1 - u)) / pass.ramp

  return {
    ...pose,
    x: pose.x - offset * Math.sin(pose.h),
    y: pose.y + offset * Math.cos(pose.h),
    h: pose.h + Math.atan(slope),
    activity: 'overtaking',
  }
}

// Reserve enough straight road for both lane changes. A queue, blind curve
// or short stop has no passing benefit worth borrowing an opposing lane.
export function planPass(
  t: Traveller,
  roadUsers: readonly Traveller[],
  near: readonly Traveller[],
) {
  if (
    t.actor.kind !== 'car' ||
    t.pose.hidden ||
    t.pose.speed < 2.5 ||
    t.pose.waitingFor ||
    t.pose.returning
  )
    return

  const p = t.pose,
    road = p.road ?? t.actor.path,
    at = p.roadAlong ?? p.distance

  if (!road?.passingOffset || at == null) return

  const c = Math.cos(p.h),
    s = Math.sin(p.h)

  for (const leader of near) {
    const q = leader.pose

    const bicycle = leader.actor.kind === 'cycle' && q.activity === 'cycling'

    if (q.hidden || q.waitingFor) continue
    if (
      !bicycle &&
      (q.speed > 0.1 ||
        !['parkedCar', 'delivering', 'loading', 'boarding'].includes(
          q.activity ?? '',
        ))
    )
      continue

    const dx = q.x - p.x,
      dy = q.y - p.y

    const gap = dx * c + dy * s
    const side = dy * c - dx * s
    const width = t.size[1] + leader.size[1]

    if (gap > 28 || Math.abs(side) >= width || Math.cos(p.h - q.h) < 0.985)
      continue

    const ramp = Math.max(10, p.speed * 2.8)
    const buffer = t.size[0] + leader.size[0] + 1.4
    // The cyclist keeps moving throughout the manoeuvre. Allow enough
    // distance even if they regain their cruise speed before we merge.
    const speed = bicycle ? Math.max(q.speed, leader.actor.cruise ?? 0) : 0

    if (speed > p.speed - 1) continue

    const start = at + (gap - buffer) / (1 - q.speed / p.speed) - ramp
    const end = at + (gap + buffer) / (1 - speed / p.speed) + ramp

    if (
      start < at ||
      start - at > 3 ||
      end + 6 > road.length ||
      at < 6 ||
      (p.nextStopAlong ?? Infinity) < end + 6
    )
      continue
    if (
      (road.conflicts ?? road.junctions)?.some(
        (g) => g.distance >= start - 10 && g.distance <= end + 12,
      )
    )
      continue

    const shift = road.passingOffset

    if (Math.abs(side - shift) < width + 0.18) continue

    const pass = { leader, road, start, end, shift, ramp }
    const duration = (end - at) / p.speed + 1
    const departure = leader.actor.pose(leader.clock + duration)

    if (
      !bicycle &&
      !departure.hidden &&
      Math.hypot(departure.x - q.x, departure.y - q.y) > 0.6
    )
      continue

    for (let d = at; d <= end + 4; d += 0.5) {
      const point = road.at(d)

      if (
        Math.cos(point.h - p.h) < 0.999 ||
        Math.abs((point.y - p.y) * c - (point.x - p.x) * s) > 0.25
      )
        return

      const ahead = bicycle
        ? leader.actor.pose(leader.clock + (d - at) / p.speed)
        : q

      if (bicycle && (ahead.hidden || Math.cos(ahead.h - p.h) < 0.98)) return
      if (
        bodiesMeet(
          shiftedPose(pass, { ...point, distance: d, speed: p.speed }),
          t.size,
          ahead,
          leader.size,
        )
      )
        return
    }

    for (const other of roadUsers) {
      if (other === t || other === leader || other.pose.hidden) continue

      const b = other.pose
      const x = (b.x - p.x) * c + (b.y - p.y) * s
      const y = (b.y - p.y) * c - (b.x - p.x) * s
      const margin = other.size[0] + t.size[0] + 3
      const approach = Math.max(b.speed, other.actor.cruise ?? 0) * duration

      if (
        x < -margin - approach ||
        x > end - at + margin + approach ||
        Math.abs(y) > 6 + approach
      )
        continue
      // Include the pull-out and re-entry gaps as well as oncoming traffic.
      if (other.overtake) return

      for (let time = 0; time <= duration + 0.25; time += 0.25) {
        const f = time === 0 ? b : other.actor.pose(other.clock + time)

        if (f.hidden) continue

        const along = (f.x - p.x) * c + (f.y - p.y) * s
        const lateral = (f.y - p.y) * c - (f.x - p.x) * s

        if (
          along > -margin &&
          along < end - at + margin &&
          lateral > shift - other.size[1] - 1.3 &&
          lateral < other.size[1] + 1.3
        )
          return
      }
    }

    return pass
  }
}
