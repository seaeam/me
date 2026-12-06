import type { Heading, RoadPose, Footprint } from './traffic-types'
import type { bodiesMeet } from './traffic-bodies'

interface CrossingBody {
  actor: { id: string; kind: string }
  size: Footprint
  pose: RoadPose
  clock?: number
  offDuty?: boolean
  crossings?: WeakMap<CrossingBody, { winner: CrossingBody; until: number }>
}

interface Traveller extends CrossingBody {
  actor: CrossingBody['actor'] & { pose(time: number): RoadPose }
  clock: number
  offset: readonly [number, number]
  prediction?: { clock: number; path: RoadPose[] }
}

// Project the same curved routes the simulation will actually follow.
const shoulderClearance: Footprint = [0.41, 0.41]
const leads = Array.from({ length: 21 }, (_, i) => (i + 1) * 0.15)

function projected(t: Traveller) {
  if (t.prediction?.clock !== t.clock) {
    t.prediction = {
      clock: t.clock,
      path: leads.map((lead) => t.actor.pose(t.clock + lead)),
    }
  }

  return t.prediction.path
}

// true grants passage to the pedestrian, false to the vehicle. No reservation
// is needed when the projected bodies pass at different times.
export function pedestrianPriority(
  vehicle: Traveller,
  walker: CrossingBody,
  walkSpeed: number,
  walkAt: (
    lead: number,
    index: number,
  ) => Heading & { hidden?: boolean; indoor?: RoadPose['indoor'] },
  meet: typeof bodiesMeet,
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
    (driveSpeed + walkSpeed) * leads[leads.length - 1]

  if (Math.abs(p.x - q.x) > reach || Math.abs(p.y - q.y) > reach) return null

  const drive = projected(vehicle)

  const intersects = (v: RoadPose, w: ReturnType<typeof walkAt>) =>
    !v.hidden && !w.hidden && !w.indoor && meet(v, vehicle.size, w, walker.size)

  const reserved = walker.crossings?.get(vehicle)

  const active =
    reserved &&
    !walker.offDuty &&
    reserved.winner.clock != null &&
    reserved.until > reserved.winner.clock &&
    !reserved.winner.pose.waitingFor

  if (active && reserved.winner === walker) return true

  let last = -1

  for (let i = 0; i < leads.length; i++) {
    if (intersects(drive[i], walkAt(leads[i], i))) last = i
  }

  if (last < 0 && !active) return null

  // The outer corner of a turning vehicle sweeps across the pavement. Allow
  // ten centimetres around the shoulders when deciding if waiting is safe.
  if (
    drive.some((v) => !v.hidden && meet(v, vehicle.size, p, shoulderClearance))
  )
    return true
  if (active) return false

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

  const priority = pedestrianPriority(
    vehicle,
    walker,
    walkSpeed,
    (_, i) => {
      if (held) return p

      const w = projected(walker)[i]
      const [dx, dy] = walker.offset

      return dx || dy ? { ...w, x: w.x + dx, y: w.y + dy } : w
    },
    meet,
  )

  return priority === !walking
}
