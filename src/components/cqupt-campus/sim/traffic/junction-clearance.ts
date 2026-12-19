import {
  followingSpeed,
  normalBraking,
  limitPace,
  safeSpeed,
  standstillGap,
} from './car-following'
import { inReverse } from './motor-traffic'
import type { RoadBody, Pace } from './car-following'
import type { bodiesMeet as overlapBodies } from './traffic-bodies'
import type {
  RoadPose,
  Road,
  Footprint,
  Junction,
  Heading,
} from './traffic-types'

interface CrossingBody extends RoadBody {
  actor: RoadBody['actor'] & {
    kind: string
    cruise?: number
    pose?(time: number): RoadPose
  }
  clock: number
  yieldTo?: { vehicle: unknown } | null
}

interface Contact {
  first: number
  last: number
}

// Progress is measured along each vehicle's own lane. Release a turning
// corner early only when even normal braking can't leave the first car
// in it by the time the second can arrive at full speed.
function clearsFirst(
  a: CrossingBody,
  at: number,
  contact: Contact,
  b: CrossingBody,
  bt: number,
  next: Contact,
) {
  if (a.pose.waitingFor || a.pose.nextStopAlong != null || !Number.isFinite(at))
    return false

  const speed = a.pose.speed
  const remaining = speed * speed - 2 * normalBraking * (contact.last - at)

  if (remaining <= 0 || bt >= next.first) return false

  const clear = (speed - Math.sqrt(remaining)) / normalBraking

  const cruise = Math.max(
    b.pose.speed,
    b.actor.cruise ?? 0,
    b.actor.pose?.(b.clock).speed ?? 0,
  )

  return cruise > 0 && (next.first - bt) / cruise > clear + 0.5
}

interface Area {
  start: number
  end: number
}
interface Movement {
  path: Road
  gate: Junction
}
interface SweptBox extends Heading {
  size: Footprint
  exit: Heading & { size: Footprint }
  samples: Heading[]
}
interface Reservation extends Movement {
  area: Area
  box: SweptBox
}

type JunctionQueue<T> = {
  owners: Map<T, Reservation>
  waiting: Map<T, Reservation>
}

const farEdge = 7

// Distance is measured at the centre of the vehicle. Keep its nose outside
// the turning area until the junction has room for it.
// The mapped entry and exit identify the turn. Stop at the near edge of
// that crossing. Keep the wider margin for an unspecified turn or blind bend.
export const approachDistance = (halfLength: number, gate?: Junction) =>
  (gate?.movement && !gate.bend && !gate.opposingCoachTurn ? farEdge : 15) +
  halfLength

export const exitDistance = (halfLength: number) => farEdge + halfLength

// If a bus cannot stop between a bend and the next crossing, both must be
// clear before it enters either one. Keep each movement's own swept box.
function reservationRanges(gates: readonly Junction[], halfLength: number) {
  const ranges = []
  let area: Area | undefined
  let previous: Junction | undefined

  for (const gate of gates) {
    const start = gate.distance - approachDistance(halfLength, gate),
      end = gate.distance + exitDistance(halfLength)

    // A long string of curve samples is not one giant intersection.
    // Split where the vehicle can fit between consecutive bends.
    const refuge =
      previous &&
      (previous.bend || gate.bend) &&
      gate.distance - previous.distance > 2 * halfLength + standstillGap + 6

    if (!area || start > area.end || refuge) area = { start, end }
    else area.end = Math.max(area.end, end)

    ranges.push({ gate, area })
    previous = gate
  }

  return ranges
}

// Orient the swept box with the junction so parallel lanes stay distinct.
export function sweptLane(
  path: Road,
  distance: number,
  [halfLength, halfWidth]: Footprint,
): SweptBox {
  const samples = []
  const origin = path.at(distance)

  const cos = Math.cos(origin.h),
    sin = Math.sin(origin.h)

  let left = Infinity,
    right = -Infinity,
    low = Infinity,
    high = -Infinity

  for (
    let d = -Math.ceil(approachDistance(halfLength));
    d <= exitDistance(halfLength);
    d += 0.5
  ) {
    const p = path.at(Math.max(0, Math.min(path.length, distance + d)))

    samples.push(p)

    const dx = p.x - origin.x,
      dy = p.y - origin.y

    const x = dx * cos + dy * sin,
      y = dy * cos - dx * sin

    const along = Math.abs(Math.cos(p.h - origin.h)),
      across = Math.abs(Math.sin(p.h - origin.h))

    const halfX = halfLength * along + halfWidth * across,
      halfY = halfWidth * along + halfLength * across

    left = Math.min(left, x - halfX)
    right = Math.max(right, x + halfX)
    low = Math.min(low, y - halfY)
    high = Math.max(high, y + halfY)
  }

  const x = (left + right) / 2,
    y = (low + high) / 2

  // Park the rear at the far edge and reserve the following gap at the nose.
  const clear = path.at(
    Math.min(path.length, distance + exitDistance(halfLength)),
  )

  const margin = standstillGap / 2

  return {
    x: origin.x + x * cos - y * sin,
    y: origin.y + x * sin + y * cos,
    h: origin.h,
    samples,
    exit: {
      x: clear.x + margin * Math.cos(clear.h),
      y: clear.y + margin * Math.sin(clear.h),
      h: clear.h,
      size: [halfLength + margin, halfWidth],
    },
    size: [(right - left) / 2 + 0.08, (high - low) / 2 + 0.08],
  }
}

// On a shared approach, the head of the queue still goes first when its
// turn differs from the movement a following driver wants to reserve.
function turningAhead(
  vehicle: CrossingBody,
  gate: Junction,
  other: CrossingBody,
  lane: Road | null | undefined,
  along: number | undefined,
) {
  return (
    gate.entry &&
    lane !== (vehicle.pose.road ?? vehicle.actor.path) &&
    lane?.junctions?.length &&
    along != null &&
    followingSpeed(vehicle, other) != null &&
    lane.junctions.some(
      (turn) =>
        turn.key === gate.key &&
        turn.entry === gate.entry &&
        turn.movement !== gate.movement &&
        along <= turn.distance &&
        along >= turn.distance - approachDistance(other.size[0], turn),
    )
  )
}

export function junctionReservations<B, T extends B & CrossingBody>(
  traffic: readonly T[] | ((exit: Heading) => readonly T[]),
  bodiesMeet: typeof overlapBodies,
  waitChain?: (other: T, target: T) => boolean,
) {
  const atExit = typeof traffic === 'function' ? traffic : () => traffic
  const junctions = new Map<string, JunctionQueue<T>>()
  const laneBoxes = new WeakMap<Road, Map<Junction, Map<Footprint, SweptBox>>>()

  const laneRanges = new WeakMap<
    readonly Junction[],
    Map<Footprint, ReturnType<typeof reservationRanges>>
  >()

  const movementConflicts = new WeakMap<SweptBox, WeakMap<SweptBox, Contact>>()

  function crossingBox(gate: Junction, path: Road, size: Footprint) {
    let lane = laneBoxes.get(path)

    if (!lane) laneBoxes.set(path, (lane = new Map()))

    let sizes = lane.get(gate)

    if (!sizes) lane.set(gate, (sizes = new Map()))

    let box = sizes.get(size)

    if (!box) {
      box = sweptLane(path, gate.distance, size)
      sizes.set(size, box)
    }

    return box
  }

  function contactInterval(
    box: SweptBox,
    size: Footprint,
    held: SweptBox,
    otherSize: Footprint,
  ) {
    if (!bodiesMeet(box, box.size, held, held.size)) return

    // The outer box can cover both lanes of a bend. Reserve it only when
    // the two swept vehicle bodies can actually touch.
    let pairs = movementConflicts.get(box)

    if (!pairs) movementConflicts.set(box, (pairs = new WeakMap()))

    // Pad each end of the contact interval by one half-metre sample.
    let contact = pairs.get(held)

    if (!contact) {
      let first = Infinity,
        last = -Infinity

      const origin = Math.ceil(approachDistance(otherSize[0]))

      for (let i = 0; i < held.samples.length; i++) {
        if (
          !box.samples.some((a) =>
            bodiesMeet(a, size, held.samples[i], otherSize),
          )
        )
          continue

        first = Math.min(first, (i - 1) * 0.5 - origin)
        last = (i + 1) * 0.5 - origin
      }

      contact = { first, last }
      pairs.set(held, contact)
    }

    return contact.last === -Infinity ? undefined : contact
  }

  function sharesMovement(path: Road, gate: Junction, held: Movement) {
    return (
      (path === held.path && gate === held.gate) ||
      (gate.movement && gate.movement === held.gate.movement)
    )
  }

  function clearanceBlocker(
    vehicle: T,
    { exit, samples }: SweptBox,
    gate: Junction,
  ) {
    return atExit(exit).find((other) => {
      const p = other.pose

      if (other === vehicle || p.hidden) return false

      const occupied = bodiesMeet(exit, exit.size, p, other.size)

      const lane = p.road ?? other.actor.path
      const along = p.roadAlong ?? p.distance

      if (turningAhead(vehicle, gate, other, lane, along)) return true
      // A vehicle already inside the crossing can be waiting for a berth
      // downstream. Its footprint still blocks turns even without a booking.
      if (
        p.speed < 0.1 &&
        p.waitingFor &&
        !occupied &&
        gate.movement &&
        other.actor.kind !== 'student' &&
        along != null &&
        lane?.junctions?.some(
          (j) =>
            j.key === gate.key &&
            Math.abs(j.distance - along) < exitDistance(other.size[0]),
        )
      ) {
        const at = vehicle.pose.roadAlong ?? vehicle.pose.distance

        const first =
          at == null
            ? 0
            : Math.max(
                0,
                Math.floor(
                  (at -
                    gate.distance +
                    Math.ceil(approachDistance(vehicle.size[0]))) *
                    2,
                ),
              )

        for (let i = first; i < samples.length; i++)
          if (bodiesMeet(samples[i], vehicle.size, p, other.size)) return true
      }
      if (p.speed < 0.1 || inReverse(p.activity)) return occupied
      if (other.actor.kind === 'student' || !lane || along == null) return false

      // A bus may turn into the exit from another arm of this junction.
      // Its timetable includes the stop even before it shares our lane.
      const stoppingHere =
        p.nextStopAlong != null &&
        p.timetable &&
        bodiesMeet(exit, exit.size, lane.at(p.nextStopAlong), other.size)

      if (!occupied && !stoppingHere) return false

      // A queue can still occupy the exit while inching forward. Compare
      // its observed progress with the time our tail needs to clear the road.
      const speed =
        vehicle.actor.cruise ??
        vehicle.actor.pose?.(vehicle.clock).speed ??
        vehicle.pose.speed

      if (!(speed > 0)) return occupied

      const at = vehicle.pose.roadAlong ?? vehicle.pose.distance
      const entry = gate.distance - approachDistance(vehicle.size[0], gate)
      const clear = gate.distance + exitDistance(vehicle.size[0])
      const seconds = (clear - Math.max(at ?? NaN, entry)) / speed

      if (stoppingHere && other.actor.pose) {
        const scheduled = other.actor.pose(other.clock + seconds)

        if (
          !scheduled.hidden &&
          scheduled.road === lane &&
          bodiesMeet(exit, exit.size, scheduled, other.size)
        )
          return true
      }
      if (!occupied) return false

      const direction = p.returning ? -1 : 1
      const future = lane.at(along + direction * p.speed * seconds)

      return bodiesMeet(exit, exit.size, future, other.size)
    })
  }

  function junctionBlocker(
    t: T,
    next: RoadPose,
    pace?: Pace<B>,
    restoring = false,
  ) {
    const path = next.road ?? t.actor.path
    const gates = path?.conflicts ?? path?.junctions

    if (!path || !gates?.length) return null

    const approaching = []

    let bySize = laneRanges.get(gates)

    if (!bySize) laneRanges.set(gates, (bySize = new Map()))

    let ranges = bySize.get(t.size)

    if (!ranges) {
      ranges = reservationRanges(gates, t.size[0])
      bySize.set(t.size, ranges)
    }

    const along = next.roadAlong ?? next.distance

    if (along == null) return null

    const look = pace ? next.speed + next.speed ** 2 / 5 + 1 : 0

    for (const { gate, area } of ranges) {
      const gap = gate.distance - along

      // A vehicle ahead can turn across our line before we reach the
      // crossing. Preserve its place in the approach queue.
      if (
        !restoring &&
        !pace &&
        gate.entry &&
        along + look < area.start &&
        gap <= approachDistance(t.size[0])
      ) {
        const leader = atExit(next).find(
          (other) =>
            other !== t &&
            !other.pose.hidden &&
            turningAhead(
              t,
              gate,
              other,
              other.pose.road ?? other.actor.path,
              other.pose.roadAlong ?? other.pose.distance,
            ),
        )

        if (leader) return leader
      }
      if (
        (restoring && Math.abs(gap) > exitDistance(t.size[0])) ||
        along + look < area.start ||
        along > gate.distance + exitDistance(t.size[0])
      )
        continue

      let queue = junctions.get(gate.key)

      if (!queue) {
        queue = { owners: new Map(), waiting: new Map() }
        junctions.set(gate.key, queue)
      }

      const { owners, waiting } = queue
      const box = crossingBox(gate, path, t.size)

      let conflict

      for (const [other, held] of owners) {
        if (other === t) continue

        const p = other.pose
        const position = p.roadAlong ?? p.distance ?? NaN

        // A bus yielding inside the reserved approach still occupies it.
        // An opposing turn must leave room for its nose to move off again.
        if (
          p.hidden ||
          // A negotiated retreat transfers the reservation to the vehicle
          // being let through. Contact checks still protect both bodies.
          other.yieldTo?.vehicle === t ||
          (p.waitingFor &&
            p.speed < 0.1 &&
            waitChain?.(other, t) &&
            !box.samples.some((sample) =>
              bodiesMeet(sample, t.size, p, other.size),
            )) ||
          (p.road ?? other.actor.path) !== held.path ||
          position > held.gate.distance + exitDistance(other.size[0]) ||
          position < held.area.start - 1
        ) {
          owners.delete(other)
          continue
        }
        // A convoy using the same directed road edges is already separated by
        // its bumper gaps. Crossing and merging movements still need the box.
        if (sharesMovement(path, gate, held)) continue
        // A longer bus can reach its reservation line before the smaller
        // vehicle in front. Let the head of that queue finish the turn.
        if (
          position <= held.gate.distance &&
          (followingSpeed(other, t) != null ||
            (gate.entry &&
              gate.entry === held.gate.entry &&
              held.gate.distance - position > gap + t.size[0] + other.size[0]))
        )
          continue
        // A snapshot can start mid-merge. Once the leading vehicle has
        // joined the shared exit, both cars form one queue. Keep their
        // crossing clear of other turns while normal following sets the gap.
        if (
          gate.movement &&
          held.gate.movement &&
          gate.movement.split('>')[1] === held.gate.movement.split('>')[1] &&
          ((along > gate.distance && followingSpeed(other, t) != null) ||
            (position > held.gate.distance && followingSpeed(t, other) != null))
        )
          continue

        const progress =
          gate.movement && held.gate.movement && !inReverse(p.activity)
            ? position - held.gate.distance
            : -Infinity

        // A later arrival can reserve a crossing behind a departing coach.
        // Clip BOTH sweeps at the current axles before stopping either vehicle.
        const own =
          (t.pose.roadAlong ?? t.pose.distance ?? along) - gate.distance

        const theirs = contactInterval(box, t.size, held.box, other.size)

        if (!theirs || progress > theirs.last) continue

        if (
          gate.movement &&
          held.gate.movement &&
          !inReverse(t.pose.activity)
        ) {
          const ours = contactInterval(held.box, other.size, box, t.size)

          if (!ours || own > ours.last) continue

          // A downstream queue can stop a vehicle just beyond its booking
          // line. Do not hold another arm while the exit remains blocked.
          if (
            p.waitingFor &&
            p.speed < 0.1 &&
            Number.isFinite(progress) &&
            progress < theirs.first &&
            clearanceBlocker(other, held.box, held.gate)
          ) {
            owners.delete(other)
            continue
          }

          if (
            Number.isFinite(progress) &&
            [t, other].every(
              (v) => v.actor.kind === 'car' || v.actor.kind === 'van',
            ) &&
            (clearsFirst(other, progress, theirs, t, own, ours) ||
              clearsFirst(t, own, ours, other, progress, theirs))
          )
            continue
        }

        conflict = other
        break
      }

      // A stream of cars must leave a gap for a conflicting movement that
      // has already reached its stop line. Vehicles inside finish clearing.
      const position = t.pose.roadAlong ?? t.pose.distance ?? NaN
      const atLine = Math.abs(position - area.start) <= 1

      if (
        !gate.bend &&
        !conflict &&
        !owners.has(t) &&
        position <= area.start + 1
      ) {
        for (const [other, request] of waiting) {
          if (other === t) break

          const p = other.pose

          if (
            p.hidden ||
            (p.road ?? other.actor.path) !== request.path ||
            Math.abs((p.roadAlong ?? p.distance ?? NaN) - request.area.start) >
              1
          ) {
            waiting.delete(other)
            continue
          }
          if (
            !sharesMovement(path, gate, request) &&
            contactInterval(box, t.size, request.box, other.size) &&
            !waitChain?.(other, t) &&
            !clearanceBlocker(other, request.box, request.gate)
          ) {
            conflict = other
            break
          }
        }
      }
      if (!gate.bend && conflict && atLine && !owners.has(t))
        waiting.set(t, { box, gate, path, area })

      if (!restoring && !gate.bend && !conflict && gap > 4)
        conflict = clearanceBlocker(t, box, gate)

      if (conflict) {
        const room = area.start - position

        if (!pace || !(room > 0)) return conflict

        limitPace(pace, safeSpeed(room - 0.2, 0), conflict, 'yielding')
        // The nominal tick crossed the line, but braking holds this vehicle
        // outside. Keep every crossing in the connected area available.
        if (along >= area.start) return null
      } else if (along >= area.start)
        approaching.push({ owners, waiting, box, gate, area })
    }

    // Acquire adjacent junctions together, once their exits are clear.
    for (const { owners, waiting, box, gate, area } of approaching) {
      waiting.delete(t)
      owners.set(t, { box, gate, path, area })
    }

    return null
  }

  // A restored scene can begin mid-turn. Give vehicles whose bodies are
  // already in the crossing their right of way before approaching traffic
  // requests it in the first simulation tick.
  function restore(vehicles: readonly T[]) {
    const crossing: { vehicle: T; progress: number }[] = []

    for (const vehicle of vehicles) {
      const { pose } = vehicle
      const path = pose.road ?? vehicle.actor.path
      const along = pose.roadAlong ?? pose.distance
      const gates = path?.conflicts ?? path?.junctions

      if (pose.hidden || !gates || along == null) continue

      let progress = -Infinity

      for (const gate of gates) {
        const offset = along - gate.distance
        const edge = exitDistance(vehicle.size[0])

        if (Math.abs(offset) <= edge) progress = Math.max(progress, offset)
      }

      if (Number.isFinite(progress)) crossing.push({ vehicle, progress })
    }

    crossing.sort((a, b) => b.progress - a.progress)
    for (const { vehicle } of crossing)
      junctionBlocker(vehicle, vehicle.pose, undefined, true)
  }

  function intersects(
    path: Road,
    gate: Junction,
    size: Footprint,
    other: Movement & { size: Footprint },
  ) {
    if (sharesMovement(path, gate, other)) return true

    return !!contactInterval(
      crossingBox(gate, path, size),
      size,
      crossingBox(other.gate, other.path, other.size),
      other.size,
    )
  }

  return Object.assign(junctionBlocker, { intersects, restore })
}
