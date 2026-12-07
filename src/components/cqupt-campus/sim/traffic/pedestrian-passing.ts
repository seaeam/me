import type { RoadPose, TrafficPoint } from './traffic-types'

type WalkerPose = RoadPose & { ramp?: number }

interface Walker {
  actor: {
    id: string
    kind: string
    clearSidewalk?(x: number, y: number): boolean
  }
  pose: WalkerPose
}
interface Encounter {
  other: Walker
  side: number
  time: number
}
interface WalkingBody extends Walker {
  offset: readonly [number, number]
  encounter?: Encounter | null
}

// Estimate the closest approach of two walking bodies over the next three
// seconds. Uphill steps and reserved indoor seats keep their own choreography.
function encounter(
  t: Walker,
  next: WalkerPose,
  other: Walker,
  c: number,
  s: number,
) {
  const p = other.pose

  if (!p || p.hidden || p.indoor || other === t) return null

  const dx = p.x - t.pose.x,
    dy = p.y - t.pose.y

  if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return null

  const oc = Math.cos(p.h),
    os = Math.sin(p.h)

  const same = c * oc + s * os
  const moving = p.speed > 0.05

  // At a crossing only one student needs to adjust. An opposing stream
  // keeps right, and a walker overtaking someone slower can also pass.
  if (
    moving &&
    same > -0.65 &&
    same < 0.8 &&
    other.actor.kind === 'student' &&
    !p.ramp &&
    t.actor.id < other.actor.id
  )
    return null

  const vx = next.speed * c - p.speed * oc
  const vy = next.speed * s - p.speed * os
  const time = (dx * vx + dy * vy) / (vx * vx + vy * vy)

  if (!(time > 0 && time < 3)) return null

  const lateral = (dy - time * vy) * c - (dx - time * vx) * s

  if (Math.hypot(dx - time * vx, dy - time * vy) > 1.05) return null

  const crossing = moving && Math.abs(same) < 0.8

  const side =
    moving && same < -0.65
      ? 1
      : crossing
        ? -Math.sign(os * c - oc * s)
        : Math.abs(lateral) > 0.25
          ? -Math.sign(lateral)
          : 1

  return { other, side, time }
}

export function anticipateWalker<T extends WalkingBody, P extends WalkerPose>(
  t: T,
  next: P,
  dt: number,
  studentsNear: (p: TrafficPoint) => Iterable<Walker>,
  peopleNear: (p: TrafficPoint) => Iterable<Walker>,
  safe: (t: T, p: P) => boolean,
) {
  if (
    t.actor.kind !== 'student' ||
    next.indoor ||
    (next.ramp ?? 0) > 0 ||
    !next.speed
  ) {
    t.encounter = null

    return null
  }

  const c = Math.cos(next.h),
    s = Math.sin(next.h)

  let conflict = t.encounter

  if (conflict) {
    const p = conflict.other.pose
    const along = (p.x - t.pose.x) * c + (p.y - t.pose.y) * s

    if (
      p.hidden ||
      along < -1.2 ||
      Math.hypot(p.x - t.pose.x, p.y - t.pose.y) > 10
    )
      conflict = null
  }

  if (!conflict) {
    for (const other of studentsNear(t.pose)) {
      if (other.actor.kind !== 'student') continue

      const candidate = encounter(t, next, other, c, s)

      if (candidate && (!conflict || candidate.time < conflict.time))
        conflict = candidate
    }

    for (const other of peopleNear(t.pose)) {
      const candidate = encounter(t, next, other, c, s)

      if (candidate && (!conflict || candidate.time < conflict.time))
        conflict = candidate
    }
  }

  t.encounter = conflict
  if (!conflict) return null

  const [ox, oy] = t.offset

  const sharing =
    conflict.other.actor.kind === 'student' &&
    !conflict.other.pose.ramp &&
    Math.cos(next.h - conflict.other.pose.h) < -0.65

  // A wall can leave just one walker room for a full-width sidestep.
  // The other keeps the small clearance available on their own side.
  const widths = sharing ? [1.3, 0.8, 0.4, 0.2, 0, -1.3] : [1.3, -1.3]

  for (const width of widths) {
    const target = width * conflict.side

    const sx = -target * s - ox,
      sy = target * c - oy

    const f = Math.min(1, dt / (Math.hypot(sx, sy) || 1))

    const p = {
      ...next,
      x: next.x + ox + sx * f,
      y: next.y + oy + sy * f,
      activity: 'yielding',
    }

    if (
      t.actor.clearSidewalk &&
      !t.actor.clearSidewalk(next.x - target * s, next.y + target * c)
    )
      continue
    if (!safe(t, p)) continue

    if (width < 0) conflict.side *= -1

    return p
  }

  return null
}
