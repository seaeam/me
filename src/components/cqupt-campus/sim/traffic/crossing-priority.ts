import { shiftedPose, type LaneChange } from './passing-lane'
import type { Bounds } from '../../kernel/footprint'
import type { Heading, RoadPose, Footprint } from './traffic-types'
import type { bodiesMeet } from './traffic-bodies'

type CrossingPose = Omit<RoadPose, 'speed'> & { speed?: number }

interface CrossingBody {
  actor: { id: string; kind: string }
  size: Footprint
  pose: CrossingPose
  clock?: number
  offDuty?: boolean
  crossings?: WeakMap<CrossingBody, { winner: CrossingBody; until: number }>
}

export interface CrossingVehicle extends CrossingBody {
  actor: CrossingBody['actor'] & { pose(time: number): RoadPose }
  clock: number
  braking?: boolean
  overtake?: LaneChange
  prediction?: Bounds & {
    overtake?: LaneChange
    clock: number
    speed?: number
    path: RoadPose[]
  }
}

interface Traveller extends CrossingVehicle {
  pose: RoadPose
  offset: readonly [number, number]
}

// Project the same curved routes the simulation will actually follow.
const shoulderClearance: Footprint = [0.41, 0.41]
const leads = Array.from({ length: 21 }, (_, i) => (i + 1) * 0.15)

export const takeoffAcceleration = 1.6

function projected(t: CrossingVehicle) {
  const speed =
    t.braking && (!t.pose?.waitingFor || t.pose.speed === 0)
      ? t.pose?.speed
      : undefined

  if (
    t.prediction?.clock === t.clock &&
    t.prediction.speed === speed &&
    t.prediction.overtake === t.overtake
  )
    return t.prediction

  // A vehicle restarting after a crossing needs time to regain road speed.
  // Advance along its curved route by the distance it can cover in that time.
  const cruise = speed == null ? 0 : t.actor.pose(t.clock).speed

  const recovery =
    speed == null ? 0 : Math.max(0, cruise - speed) / takeoffAcceleration

  const path: RoadPose[] = []

  const forecast = {
    clock: t.clock,
    overtake: t.overtake,
    speed,
    path,
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
  }

  for (const lead of leads) {
    const accelerating = Math.min(recovery, lead)

    const lost =
      accelerating * takeoffAcceleration * (recovery - accelerating / 2)

    const pose = shiftedPose(
      t.overtake,
      t.actor.pose(t.clock + lead - (cruise ? lost / cruise : 0)),
    )

    path.push(pose)
    forecast.minX = Math.min(forecast.minX, pose.x)
    forecast.maxX = Math.max(forecast.maxX, pose.x)
    forecast.minY = Math.min(forecast.minY, pose.y)
    forecast.maxY = Math.max(forecast.maxY, pose.y)
  }

  t.prediction = forecast

  return forecast
}

// true grants passage to the pedestrian, false to the vehicle. No reservation
// is needed when the projected bodies pass at different times.
export function pedestrianPriority(
  vehicle: CrossingVehicle,
  walker: CrossingBody,
  walkSpeed: number,
  walkAt: (
    lead: number,
    index: number,
  ) => Heading & { hidden?: boolean; indoor?: RoadPose['indoor'] },
  meet: typeof bodiesMeet,
  walkBounds?: (seconds: number) => Bounds,
) {
  const p = walker.pose
  const q = vehicle.pose ?? vehicle.actor.pose(vehicle.clock)

  if (p.indoor || p.hidden || q.hidden || Math.hypot(p.x - q.x, p.y - q.y) > 32)
    return null

  const driveSpeed =
    q.waitingFor && q.waitingFor === walker.actor.id
      ? vehicle.actor.pose(vehicle.clock).speed
      : q.speed

  if (driveSpeed === 0) return null

  const reach =
    vehicle.size[0] +
    vehicle.size[1] +
    1 +
    ((driveSpeed ?? Infinity) + walkSpeed) * leads[leads.length - 1]

  if (Math.abs(p.x - q.x) > reach || Math.abs(p.y - q.y) > reach) return null

  const reserved = walker.crossings?.get(vehicle)

  const active =
    reserved &&
    !walker.offDuty &&
    reserved.winner.clock != null &&
    reserved.until > reserved.winner.clock &&
    !reserved.winner.pose.waitingFor

  const drive = projected(vehicle)

  if (walkBounds) {
    const walk = walkBounds(leads[leads.length - 1])

    const reach =
      vehicle.size[0] + vehicle.size[1] + walker.size[0] + walker.size[1]

    // Even a rotating body fits in this margin. Disjoint swept bounds need
    // no per-instant contact tests; overlapping bounds still use both poses.
    if (
      drive.minX - walk.maxX > reach ||
      walk.minX - drive.maxX > reach ||
      drive.minY - walk.maxY > reach ||
      walk.minY - drive.maxY > reach
    )
      return null
  }

  let last = -1

  for (let i = leads.length - 1; i >= 0; i--) {
    const v = drive.path[i]

    if (v.hidden) continue

    const w = walkAt(leads[i], i)

    if (!w.hidden && !w.indoor && meet(v, vehicle.size, w, walker.size)) {
      last = i
      break
    }
  }

  // A detour or a change of pace can remove the conflict before the
  // original reservation expires. Only arbitrate an actual encounter.
  if (last < 0) {
    if (reserved) walker.crossings?.delete(vehicle)

    return null
  }

  // The outer corner of a turning vehicle sweeps across the pavement. Allow
  // ten centimetres around the shoulders when deciding if waiting is safe.
  if (
    drive.path.some(
      (v) => !v.hidden && meet(v, vehicle.size, p, shoulderClearance),
    )
  )
    return true
  if (active) return reserved.winner === walker

  const pedestrianFirst = driveSpeed == null || walkSpeed >= driveSpeed
  const winner = pedestrianFirst ? walker : vehicle

  if (winner.clock != null && Number.isFinite(winner.clock) && winner.pose) {
    walker.crossings ??= new WeakMap()
    walker.crossings.set(vehicle, { winner, until: winner.clock + leads[last] })
  }

  return pedestrianFirst
}

export function yieldsAtCrossing(
  self: Traveller,
  other: Traveller,
  meet: typeof bodiesMeet,
) {
  const walking = self.actor.kind === 'student'
  const walker = walking ? self : other
  const vehicle = walking ? other : self
  const p = walker.pose

  const held =
    walker.offDuty ||
    (p.waitingFor && p.waitingFor !== vehicle.actor.id && !p.speed)

  const walkSpeed =
    p.waitingFor === vehicle.actor.id
      ? walker.actor.pose(walker.clock).speed
      : p.speed

  const [dx, dy] = walker.offset
  let walk: ReturnType<typeof projected> | undefined

  const priority = pedestrianPriority(
    vehicle,
    walker,
    walkSpeed,
    (_, i) => {
      if (held) return p

      walk ??= projected(walker)

      const w = walk.path[i]

      return dx || dy ? { ...w, x: w.x + dx, y: w.y + dy } : w
    },
    meet,
    () => {
      if (held) return { minX: p.x, maxX: p.x, minY: p.y, maxY: p.y }

      walk ??= projected(walker)

      return dx || dy
        ? {
            minX: walk.minX + dx,
            maxX: walk.maxX + dx,
            minY: walk.minY + dy,
            maxY: walk.maxY + dy,
          }
        : walk
    },
  )

  return priority === !walking
}
