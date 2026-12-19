import type {
  Road,
  Footprint,
  RoadPose,
  TrafficPath,
  Heading,
} from './traffic-types'

export interface RoadBody {
  actor: { path?: Road | null }
  pose: RoadPose
  size: Footprint
}

export interface Pace<T> {
  limit: number
  blocker?: T | null
  activity?: string
}

interface LaneSegment {
  x: number
  y: number
  c: number
  s: number
  len: number
}

const look = 30

const lanes = new WeakMap<
  TrafficPath,
  { count: number; step: number; segments: LaneSegment[] }
>()

export const standstillGap = 1.5

// Different journeys can share just a part of a road. Match the leader to
// the next metres of the follower's lane, including the far side of a bend.
function laneSegments(path: TrafficPath) {
  let lane = lanes.get(path)

  if (lane) return lane

  const count = Math.max(1, Math.ceil(path.length / 2))
  const step = path.length / count
  const segments = []
  let a = path.at(0)

  for (let i = 0; i < count; i++) {
    const b = path.at((i + 1) * step)

    const dx = b.x - a.x,
      dy = b.y - a.y

    const len = Math.hypot(dx, dy)

    segments.push({
      x: a.x,
      y: a.y,
      c: dx / (len || 1),
      s: dy / (len || 1),
      len,
    })
    a = b
  }

  lane = { count, step, segments }
  lanes.set(path, lane)

  return lane
}

function distanceAhead(
  path: TrafficPath,
  at: number,
  direction: number,
  other: Heading,
  width: number,
) {
  const { step, segments, count } = laneSegments(path)
  const first = Math.min(count - 1, Math.floor(at / step))
  const span = Math.min(count, Math.ceil(look / step) + 1)

  const cos = Math.cos(other.h),
    sin = Math.sin(other.h)

  let nearest = width,
    ahead = null

  for (let i = 0; i < span; i++) {
    const k = first + i * direction

    if (!path.closed && (k < 0 || k >= count)) break

    const index = (k + count) % count
    const seg = segments[index]

    if (direction * (seg.c * cos + seg.s * sin) <= 0.9) continue

    const dx = other.x - seg.x,
      dy = other.y - seg.y

    const u = (dx * seg.c + dy * seg.s) / seg.len
    const lateral = Math.abs(dy * seg.c - dx * seg.s)

    if (u < 0 || u > 1 || lateral >= nearest) continue

    let d = ((index + u) * step - at) * direction

    if (path.closed && d < 0) d += path.length
    if (d <= 0 || d > look) continue

    nearest = lateral
    ahead = d
  }

  return ahead
}

export function followingSpeed(follower: RoadBody, other: RoadBody) {
  const p = follower.pose,
    q = other.pose

  const dx = q.x - p.x,
    dy = q.y - p.y

  if (Math.abs(dx) > look || Math.abs(dy) > look) return null

  const width = follower.size[1] + other.size[1]
  const path = p.road ?? follower.actor.path
  const along = p.roadAlong ?? p.distance
  const otherAlong = q.roadAlong ?? q.distance
  let ahead

  if (path?.length && along != null && Number.isFinite(along)) {
    const direction = p.returning ? -1 : 1

    if (
      path === (q.road ?? other.actor.path) &&
      otherAlong != null &&
      Number.isFinite(otherAlong)
    ) {
      if (!!p.returning !== !!q.returning) return null

      ahead = (otherAlong - along) * direction
      if (path.closed && ahead < 0) ahead += path.length
    } else {
      ahead = distanceAhead(path, along, direction, q, width)
    }
  } else {
    if (Math.cos(q.h - p.h) <= 0.9) return null

    const c = Math.cos(p.h),
      s = Math.sin(p.h)

    if (Math.abs(dy * c - dx * s) >= width) return null

    ahead = dx * c + dy * s
  }
  if (ahead == null || ahead <= 0 || ahead > look) return null

  const gap = ahead - follower.size[0] - other.size[0]

  // At walking speed the assigned bay, not a moving traffic queue,
  // determines the final parking gap. Keep clearance at both bumpers.
  const remaining =
    p.nextStopAlong != null && along != null
      ? p.nextStopAlong - along
      : Infinity

  const parking =
    q.activity === 'parkedCar' &&
    p.speed <= 2.5 &&
    remaining >= 0 &&
    remaining < 3 &&
    gap - remaining >= 0.5

  return safeSpeed(
    gap - (parking ? 0.35 : standstillGap),
    q.activity === 'givingWay' ? 0 : q.speed,
  )
}

export const normalBraking = 2.5

// One second of headway plus room to brake if the obstruction brakes now:
// v + v²/(2b) <= room + u²/(2b). A fixed stop line has u = 0.
export function safeSpeed(room: number, leadSpeed: number) {
  const braking = normalBraking

  const speed =
    Math.sqrt(Math.max(0, braking ** 2 + leadSpeed ** 2 + 2 * braking * room)) -
    braking

  return speed < 0.08 ? 0 : speed
}

export function limitPace<T>(
  pace: Pace<T>,
  speed: number,
  blocker: T,
  activity: string,
) {
  if (speed >= pace.limit) return

  pace.limit = speed
  pace.blocker = blocker
  pace.activity = activity
}
