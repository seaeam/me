import { obstacleAvoidance } from 'navcat/blocks'
import type {
  CampusActor,
  CampusPose,
  Traveller,
  WalkingBody,
} from './actor-types'
import type { TrafficPath, TrafficPoint } from './traffic-types'

type Vector = [number, number, number]
type Nearby = (p: TrafficPoint) => Iterable<WalkingBody>

const horizon = 3
const shoulder = 0.48
const passingWidth = 1.5

export function walkingVelocity(studentsNear: Nearby, peopleNear: Nearby) {
  const query = obstacleAvoidance.createObstacleAvoidanceQuery(8, 0)
  const params = { ...query.params, horizTime: horizon, adaptiveDepth: 3 }
  // The controller advances one walker at a time. Reuse the query and its
  // obstacle storage across all walkers, including when replaying missed ticks.
  const velocity: Vector = [0, 0, 0]
  const desired: Vector = [0, 0, 0]
  const obstacles: WalkingBody[] = []

  const encounters = new WeakMap<
    CampusActor,
    { neighbours: WalkingBody[]; remaining: number }
  >()

  function sample(pose: CampusPose, speed: number) {
    const { x, y } = pose

    obstacleAvoidance.resetObstacleAvoidanceQuery(query)

    const squaredDistance = ({ pose }: WalkingBody) =>
      (pose.x - x) ** 2 + (pose.y - y) ** 2

    if (obstacles.length > query.maxCircles)
      obstacles.sort((a, b) => squaredDistance(a) - squaredDistance(b))

    let radius = shoulder

    for (const body of obstacles) {
      const p = body.pose
      const v: Vector = [p.speed * Math.cos(p.h), 0, p.speed * Math.sin(p.h)]

      // At a blind corner the initial shoulders can already be inside the
      // preferred clearance. Start the sweep with disjoint circles there.
      const clearance = Math.min(
        shoulder,
        Math.sqrt(squaredDistance(body)) * 0.43,
      )

      radius = Math.min(radius, clearance)
      obstacleAvoidance.addCircleObstacle(query, [p.x, 0, p.y], clearance, v, v)
      if (query.circleCount === query.maxCircles) break
    }

    // Campus (x, y) is navcat's horizontal (x, z) plane.
    const current: Vector = [
      pose.speed * Math.cos(pose.h),
      0,
      pose.speed * Math.sin(pose.h),
    ]

    obstacleAvoidance.sampleVelocityAdaptive(
      query,
      [x, 0, y],
      radius,
      speed,
      current,
      desired,
      params,
      velocity,
    )
  }

  return function steer(
    actor: CampusActor,
    pose: CampusPose,
    next: CampusPose,
    dt: number,
    offset: boolean,
  ) {
    if (
      pose.hidden ||
      !dt ||
      next.hidden ||
      next.indoor ||
      next.entrance ||
      next.ramp ||
      !next.speed
    ) {
      encounters.delete(actor)

      return null
    }

    const { x, y } = pose

    const c = Math.cos(next.h),
      s = Math.sin(next.h)

    desired[0] = next.speed * c
    desired[2] = next.speed * s
    obstacles.length = 0

    let conflict = false
    let abeam = false

    function consider(other: WalkingBody) {
      const p = other.pose

      if (other.actor === actor || p.hidden || p.indoor) return

      const dx = p.x - x,
        dy = p.y - y

      const distance = dx * dx + dy * dy

      if (distance > 100) return

      const along = dx * c + dy * s

      const cos = Math.cos(p.h),
        sin = Math.sin(p.h)

      const same = c * cos + s * sin

      if (
        same < 0.8 &&
        distance < passingWidth ** 2 &&
        along >= -0.95 &&
        along <= 0.25
      )
        abeam = true

      // One walker keeps their course at pedestrian crossings. A visitor
      // on the steps and a passenger following a bus keep their own paths.
      if (
        p.speed > 0.05 &&
        same > -0.65 &&
        same < 0.8 &&
        other.actor.kind === 'student' &&
        !p.ramp &&
        actor.id < other.actor.id
      )
        return

      obstacles.push(other)

      const vx = desired[0] - p.speed * cos,
        vy = desired[2] - p.speed * sin

      const closest = (dx * vx + dy * vy) / (vx * vx + vy * vy)

      if (
        along > 0.25 &&
        closest > 0 &&
        closest < horizon &&
        (dx - closest * vx) ** 2 + (dy - closest * vy) ** 2 < passingWidth ** 2
      )
        conflict = true
    }

    const previous = encounters.get(actor)

    if (previous) previous.remaining -= dt
    if (previous && previous.remaining > 0) {
      for (const other of previous.neighbours) consider(other)
    } else {
      for (const other of studentsNear(pose)) consider(other)

      for (const other of peopleNear(pose)) consider(other)

      if (conflict)
        encounters.set(actor, {
          neighbours: obstacles.slice(),
          remaining: 0.25,
        })
    }

    if (!conflict) {
      if (previous) encounters.delete(actor)

      // Hold the clearance until both shoulders have passed before rejoining.
      return abeam && offset ? { forward: next.speed, across: 0 } : null
    }

    sample(pose, next.speed)

    return {
      forward: c * velocity[0] + s * velocity[2],
      across: c * velocity[2] - s * velocity[0],
    }
  }
}

export function pedestrianPassing(
  steer: ReturnType<typeof walkingVelocity>,
  safe: (t: Traveller, p: CampusPose) => boolean,
) {
  return function anticipateWalker(t: Traveller, next: CampusPose, dt: number) {
    const suggestion = steer(
      t.actor,
      t.pose,
      next,
      dt,
      Boolean(t.offset[0] || t.offset[1]),
    )

    if (!suggestion) return null

    const { x, y } = t.pose

    const c = Math.cos(next.h),
      s = Math.sin(next.h)

    // Only forward travel earns time on the original route. Sideways steps
    // and a retreat remain offsets from the same journey and doorway.
    const { forward, across } = suggestion
    const fraction = Math.max(0, Math.min(1, forward / next.speed))
    const retreat = dt * Math.min(0, forward)
    const step = dt * fraction
    const nominal = fraction === 1 ? next : t.actor.pose(t.clock + step)
    const side = across * dt
    const dx = nominal.x + t.offset[0] - x - side * s + retreat * c
    const dy = nominal.y + t.offset[1] - y + side * c + retreat * s

    const pose = {
      ...nominal,
      x: x + dx,
      y: y + dy,
      speed: Math.hypot(dx, dy) / dt,
      h: Math.atan2(dy, dx),
      activity: 'yielding',
    }

    return safe(t, pose) ? { pose, nominal, step } : null
  }
}

export interface PassingStep {
  distance: number
  lateral: number
}

export function routePassing(steer: ReturnType<typeof walkingVelocity>) {
  return (
    actor: CampusActor,
    pose: CampusPose,
    route: TrafficPath,
    from: number,
    to: number,
    lateral: number,
    dt: number,
  ): PassingStep | null => {
    if (from === to || !dt) return null

    const direction = Math.sign(to - from)
    const next = route.at(to)

    const step = steer(
      actor,
      pose,
      {
        ...next,
        speed: Math.abs(to - from) / dt,
        h: next.h + (direction < 0 ? Math.PI : 0),
      },
      dt,
      Boolean(lateral),
    )

    return (
      step && {
        distance: Math.max(
          0,
          Math.min(route.length, from + direction * step.forward * dt),
        ),
        lateral: lateral + direction * step.across * dt,
      }
    )
  }
}
