import type {
  CampusActor,
  CampusPose,
  Traveller,
  WalkingBody,
  RosterTraveller,
} from './actor-types'
import type { TrafficPoint, Footprint } from './traffic-types'
import type { Pace } from './car-following'
import { admits, canDepart, firstDepartureClock } from '../attendance'
import { followingSpeed, limitPace } from './car-following'
import { yieldsAtCrossing, takeoffAcceleration } from './crossing-priority'
import { planPass, shiftedPose } from './passing-lane'
import { gateAdmission } from './gate-admission'
import { pedestrianPassing } from './pedestrian-passing'
import { trafficNeighbours } from './traffic-neighbours'
import { walkingSpace } from './walking-space'
import { sportSessions } from '../activities/sport-session'
import { junctionReservations } from './junction-clearance'
import { acceptsVisits, venueKind } from '../../data/venues'
import {
  bellAt,
  hourOfDay,
  simulationStartHour,
  teachingActivity,
} from '../teaching-day'
import { doorTravel, shuttleDwell } from './shuttle-stop'
import { bodiesMeet, roadBodySizes } from './traffic-bodies'

export { bodiesMeet, roadBodySizes }

// In a mutual wait on a narrow bend the shorter vehicle gives way. A car
// yields to a cyclist, and IDs break ties between vehicles of the same kind.
const reversePriority: Partial<Record<string, number>> = {
  shuttle: 1,
  van: 2,
  cycle: 3,
  car: 4,
}

const arrivalRadius = 1.85

function onFoot(t: WalkingBody) {
  return (
    t.actor.kind === 'student' || t.actor.kind === 'rider' || t.pose.walkingHome
  )
}

export function trafficController(actors: CampusActor[]) {
  const sports = sportSessions(actors)

  const sizes: Partial<Record<string, Footprint>> = roadBodySizes

  const travellers = actors.map<RosterTraveller>((actor) => ({
    actor,
    clock: 0,
    offset: [0, 0],
    waited: 0,
    pose: actor.pose(0),
    size: sizes[actor.kind],
    classVisit: actor.visit && venueKind(actor.visit.place) === 'class',
  }))

  const road = travellers
    .filter((t): t is Traveller => t.size != null)
    .sort(
      (a, b) =>
        Number(b.actor.kind === 'student') - Number(a.actor.kind === 'student'),
    )

  const byId = new Map(travellers.map((t) => [t.actor.id, t]))
  const fixed = (t: Traveller) => !['car', 'student'].includes(t.actor.kind)
  const neighbours = trafficNeighbours(road)

  const space = walkingSpace(
    travellers,
    road,
    byId,
    bodiesMeet,
    neighbours.contacts,
    neighbours.walkers,
  )

  function occupied(t: Traveller, p: CampusPose) {
    return (
      !p.hidden &&
      (space.blocks(t, p) ||
        neighbours
          .contacts(p)
          .find(
            (other) =>
              other !== t &&
              !other.pose.hidden &&
              bodiesMeet(p, t.size, other.pose, other.size),
          ))
    )
  }

  // Resolve the initial snapshot before the first display. If no sampled
  // spot is free, admit the traveller at the real origin once it clears.
  for (const t of [...road.filter(fixed), ...road.filter((t) => !fixed(t))]) {
    let attempts = 0

    while (occupied(t, t.pose)) {
      if (attempts === 90) {
        t.clock = t.actor.entryClock ?? 0
        t.pose = { ...t.actor.pose(t.clock), hidden: true, speed: 0 }
        t.awaitingEntry = true
        break
      }

      attempts++
      t.clock += 0.7
      t.pose = t.actor.pose(t.clock)
    }

    neighbours.update(t)
  }

  const drivers = road.filter((t) => t.actor.cruiseForDay)
  let drivingDate: number | undefined

  space.board()

  let elapsed = 0

  // A loop can involve several vehicles and walkers. Only the participants
  // may release an advance reservation. Actual bodies always keep priority.
  function hasBody(t: RosterTraveller): t is Traveller {
    return t.size != null
  }

  function waitChain(other: WalkingBody, target: WalkingBody) {
    if (!other.pose.waitingFor) return null

    const chain: WalkingBody[] = [other]
    let next = byId.get(other.pose.waitingFor)

    while (next && hasBody(next) && !chain.includes(next)) {
      if (next === target) return chain

      chain.push(next)
      next = next.pose.waitingFor ? byId.get(next.pose.waitingFor) : undefined
    }

    return null
  }

  function blocksBody(t: Traveller, p: CampusPose, other: WalkingBody) {
    if (!bodiesMeet(p, t.size, other.pose, other.size)) return false
    if (t.actor.kind !== 'student' || other.actor.kind !== 'student')
      return true

    // Turning shoulders can overlap the clearance margins. Keep the physical
    // bodies apart and allow the step that increases their separation.
    const distance = Math.hypot(p.x - other.pose.x, p.y - other.pose.y)

    return (
      distance <= 0.58 ||
      distance <=
        Math.hypot(t.pose.x - other.pose.x, t.pose.y - other.pose.y) ||
      bodiesMeet(p, [0.25, 0.22], other.pose, [0.25, 0.22])
    )
  }

  function blocked(
    t: Traveller,
    next: CampusPose,
    pace?: Pace<WalkingBody> | null,
  ) {
    const pedestrian = space.crossing(t, next)

    if (pedestrian) return pedestrian

    // Road priority checks students first. Other students can only block
    // this walker by contact; approaching vehicles retain the full horizon.
    if (t.actor.kind === 'student') {
      for (const other of neighbours.walkers(next))
        if (other !== t && !other.pose.hidden && blocksBody(t, next, other))
          return other

      for (const vehicle of neighbours.vehicles(next))
        if (
          !vehicle.pose.hidden &&
          (yieldsAtCrossing(t, vehicle, bodiesMeet) ||
            blocksBody(t, next, vehicle))
        )
          return vehicle

      return null
    }

    for (const other of neighbours.near(next)) {
      if (other === t || other.pose.hidden) continue
      if (
        other.actor.kind === 'student' &&
        yieldsAtCrossing(t, other, bodiesMeet)
      )
        return other
      if (blocksBody(t, next, other)) return other
      if (t.overtake?.leader === other) continue
      // At a junction the traveller already waiting for us has ceded passage.
      // Its occupied body still wins the contact test above.
      if (
        other.pose.waitingFor &&
        Math.abs(next.x - other.pose.x) < 16 &&
        Math.abs(next.y - other.pose.y) < 16 &&
        waitChain(other, t)
      )
        continue
      if (other.actor.kind !== 'student') {
        const limit = followingSpeed(t, other)

        if (limit != null) {
          if (pace) limitPace(pace, limit, other, 'queued')
          else if (limit < next.speed) return other

          continue
        }
      }
      if (
        other.actor.kind !== 'student' &&
        Math.abs(next.x - other.pose.x) < 16 &&
        Math.abs(next.y - other.pose.y) < 16
      ) {
        // Leave room to clear the junction, including the sweep of the tail.
        // A waiting vehicle stays back from the other lane's turning path.
        const sameLane = Math.cos(next.h - other.pose.h) > 0.9

        if (sameLane && other.pose.speed > 0) continue
        if (t.aheadClock !== t.clock) {
          t.aheadClock = t.clock
          t.ahead = Array.from({ length: 8 }, (_, i) =>
            shiftedPose(t.overtake, t.actor.pose(t.clock + (i + 1) * 0.3)),
          )
        }
        if (
          t.ahead?.some((ahead, i) => {
            if (
              ahead.hidden ||
              !bodiesMeet(ahead, t.size, other.pose, other.size)
            )
              return false
            if (
              other.pose.speed < 0.2 ||
              other.pose.waitingFor ||
              other.braking ||
              other.yieldTo
            )
              return true

            // A crossing car may have left before our nose gets there. Allow
            // for slower progress, but never clear an occupied next step.
            const future = shiftedPose(
              other.overtake,
              other.actor.pose(other.clock + (i + 1) * 0.24),
            )

            return (
              !future.hidden && bodiesMeet(ahead, t.size, future, other.size)
            )
          })
        )
          return other
      }
    }

    return null
  }

  const junctionBlocker = junctionReservations<WalkingBody, Traveller>(
    neighbours.atExit,
    bodiesMeet,
    (a, b) => Boolean(waitChain(a, b)),
  )

  junctionBlocker.restore(road)

  const gateMeter = new Map<string, number>()

  const canEnter = gateAdmission(
    road,
    junctionBlocker.intersects,
    roadBodySizes.car,
  )

  function dispatch(
    requests: { t: Traveller; nominal: CampusPose; key: string }[],
    dt: number,
  ) {
    // A returning car joins the end of the queue. A blocked route still
    // leaves the gate available to an older, conflict-free movement.
    requests.sort((a, b) => (a.t.queuedAt ?? 0) - (b.t.queuedAt ?? 0))
    for (const { t, nominal, key } of requests) {
      if (
        elapsed < (gateMeter.get(key) ?? 0) ||
        !canEnter(t, elapsed) ||
        blocked(t, nominal) ||
        junctionBlocker(t, nominal)
      )
        continue

      gateMeter.set(key, elapsed + dt + 2.5)
      t.queuedAt = undefined
      t.braking = false
      t.waited = 0
      t.clock += dt
      t.pose = nominal
      neighbours.update(t)
    }
  }

  function safeStep(t: Traveller, p: CampusPose, actualFootstep = false) {
    if (
      !p.entrance &&
      !p.indoor &&
      t.actor.clearSidewalk &&
      !t.actor.clearSidewalk(p.x, p.y)
    )
      return false

    return (
      !space.blocks(t, p) &&
      !neighbours.contacts(p).some((other) => {
        if (
          other === t ||
          other.pose.hidden ||
          Math.hypot(p.x - other.pose.x, p.y - other.pose.y) >
            t.size[0] +
              t.size[1] +
              other.size[0] +
              other.size[1] +
              0.5 * other.pose.speed
        )
          return false
        if (blocksBody(t, p, other)) {
          if (actualFootstep && !p.indoor && !p.entrance)
            other.stopover?.yieldPassage?.(t.pose, p, t.size[1])

          return true
        }

        return (
          other.actor.kind !== 'student' &&
          other.pose.speed > 0 &&
          bodiesMeet(p, t.size, other.actor.pose(other.clock + 0.5), other.size)
        )
      })
    )
  }

  const anticipateWalker = pedestrianPassing(space.steer, safeStep)

  function stepAside(t: Traveller, blocker: WalkingBody, dt: number) {
    const nominal = t.actor.pose(t.clock)

    // The first part of the lobby is still the two-way doorway. A visitor
    // leaving the desk can move aside for an incoming resident here.
    if (
      nominal.indoor &&
      (!t.actor.visit ||
        !nominal.returning ||
        (nominal.distance ?? Infinity) > t.actor.visit.gate + 1.7)
    )
      return false
    if ((nominal.ramp ?? 0) > 0) {
      const door = t.actor.visit

      if (
        !door ||
        !onFoot(blocker) ||
        blocker.pose.speed > 0.1 ||
        t.waited < 0.8
      )
        return false

      const side = (p: TrafficPoint) =>
        (p.x - door.door[0]) * door.u[0] + (p.y - door.door[1]) * door.u[1]

      const across = side(t.pose)
      const target = side(blocker.pose) > across ? -0.74 : 0.74
      const dx = Math.max(-dt, Math.min(dt, target - across))

      if (Math.abs(dx) < 0.001) return false

      const x = t.pose.x + dx * door.u[0],
        y = t.pose.y + dx * door.u[1]

      const depth =
        (x - door.door[0]) * door.n[0] + (y - door.door[1]) * door.n[1]

      const p = {
        ...nominal,
        x,
        y,
        speed: Math.abs(dx) / dt,
        waitingFor: blocker.actor.id,
        activity: 'yielding',
      }

      if (depth >= -door.run && depth <= 1.7 && Math.abs(across + dx) <= 0.82) {
        p.entrance = door.place.id
        p.entranceDistance = door.gate + depth
      }
      if (!safeStep(t, p)) return false

      t.offset = [x - nominal.x, y - nominal.y]
      t.pose = p

      return true
    }

    const [ox, oy] = t.offset
    const walker = onFoot(blocker)

    // Step across the walking route towards the nearer free end. Stepping
    // sideways relative to a bus would send a crossing walker back and forth.
    const dx = -Math.sin(nominal.h),
      dy = Math.cos(nominal.h)

    const relative = nominal.h - blocker.pose.h

    // A previous detour may have brought the walker to a second vehicle.
    // Measure its outer edge from the original walk, including that offset.
    const across =
      (blocker.pose.x - nominal.x) * dx + (blocker.pose.y - nominal.y) * dy

    const clearance = walker
      ? Math.max(1.5, Math.abs(across) + 0.9)
      : Math.max(
          4,
          Math.abs(across) +
            Math.abs(Math.sin(relative)) * blocker.size[0] +
            Math.abs(Math.cos(relative)) * blocker.size[1] +
            0.7,
        )

    // Keep the chosen side until the walkers have passed. Try the other side
    // only when starting the manoeuvre, for instance next to a retaining wall.
    const away =
      Math.sign(
        (t.pose.x - blocker.pose.x) * dx + (t.pose.y - blocker.pose.y) * dy,
      ) || 1

    const side = Math.sign(ox * dx + oy * dy)

    const preferred = walker
      ? Math.abs(
          (t.pose.x - blocker.pose.x) * dx + (t.pose.y - blocker.pose.y) * dy,
        ) > 0.2
        ? away
        : 1
      : t.passing?.blocker === blocker
        ? t.passing.side
        : side || away

    const sides = [preferred, -preferred]

    for (const side of sides) {
      const sx = ox + side * dx * dt,
        sy = oy + side * dy * dt

      // An earlier detour may run along the new heading after a bend. Only
      // the offset across this walk needs to clear the current obstruction.
      const lateral = sx * dx + sy * dy

      if (side * lateral > clearance) continue

      const p = {
        ...nominal,
        x: nominal.x + sx,
        y: nominal.y + sy,
        speed: 1,
        waitingFor: blocker.actor.id,
        activity: 'yielding',
      }

      if (!safeStep(t, p)) continue

      if (!walker) t.passing = { blocker, side }

      t.offset = [sx, sy]
      t.pose = p

      return true
    }

    return false
  }

  // If two turning vehicles reach each other's swept body before either
  // clears the junction, one reverses along its own lane and gives way.
  function backUp(t: Traveller, dt: number) {
    const turn = t.yieldTo

    if (!turn) return false
    if (
      (turn.vehicle.clock != null && turn.vehicle.clock > turn.clock + 2) ||
      (turn.backed >= 7 && turn.wait > 6)
    ) {
      t.yieldTo = null

      return false
    }

    turn.wait += dt
    if (turn.backed < 7) {
      // Service clocks can start before zero. Only the part of the current
      // run already driven is available for reversing towards the gate.
      const run = t.pose.timetable

      const travelled =
        run &&
        t.pose.secondsToExit != null &&
        Number.isFinite(t.pose.secondsToExit)
          ? run.end - run.start - t.pose.secondsToExit
          : t.clock

      const rewind = Math.min(Math.max(0, travelled), dt * 0.4)
      const raw = t.actor.pose(t.clock - rewind)

      const p = { ...raw, x: raw.x + t.offset[0], y: raw.y + t.offset[1] }
      const distance = Math.hypot(p.x - t.pose.x, p.y - t.pose.y)

      const free =
        distance > 0 &&
        !p.hidden &&
        (!t.actor.clearSidewalk || t.actor.clearSidewalk(p.x, p.y)) &&
        !space.blocks(t, p) &&
        !neighbours
          .contacts(p)
          .some(
            (o) =>
              o !== t &&
              !o.pose.hidden &&
              bodiesMeet(p, t.size, o.pose, o.size),
          )

      if (free) {
        turn.backed += distance
        t.clock -= rewind
        t.pose = {
          ...p,
          activity: t.actor.kind === 'student' ? 'yielding' : 'givingWay',
          speed: distance / dt,
          waitingFor: turn.vehicle.actor.id,
        }

        return true
      }
    }
    // On a tight S-bend the chosen car may be unable to reverse at all:
    // its front corner would sweep through the other vehicle. Exchange
    // roles only on a mutual standstill, keeping all rear contact tests.
    if (
      turn.wait > 1.8 &&
      turn.backed < 1 &&
      !onFoot(t) &&
      !onFoot(turn.vehicle) &&
      turn.vehicle.pose.waitingFor === t.actor.id &&
      !turn.vehicle.pose.speed &&
      !turn.vehicle.pose.atStopNumber
    ) {
      const other = byId.get(turn.vehicle.actor.id)

      if (other && hasBody(other) && !other.yieldTo) {
        other.yieldTo = { vehicle: t, clock: t.clock, backed: 0, wait: 0 }
        t.yieldTo = null
        t.waited = 0

        return false
      }
    }
    if (turn.wait > 8) {
      t.yieldTo = null

      return false
    }

    t.pose = {
      ...t.pose,
      speed: 0,
      waiting: true,
      activity: t.actor.kind === 'student' ? 'yielding' : 'reverseWait',
      waitingFor: turn.vehicle.actor.id,
    }

    return true
  }

  function resumeLane(t: Traveller, next: CampusPose, dt: number) {
    const [ox, oy] = t.offset,
      distance = Math.hypot(ox, oy)

    if (!distance) {
      t.passing = null

      return next
    }

    const factor = Math.max(0, 1 - (dt * 0.75) / distance)

    const sx = ox * factor,
      sy = oy * factor

    const closer = { ...next, x: next.x + sx, y: next.y + sy }

    if (safeStep(t, closer) && !blocked(t, closer)) return closer

    const held = { ...next, x: next.x + ox, y: next.y + oy }

    if (
      t.actor.kind === 'student' &&
      t.actor.clearSidewalk &&
      !next.entrance &&
      !next.indoor &&
      !t.actor.clearSidewalk(held.x, held.y)
    ) {
      // A lateral detour can end at a facade corner. Move back toward
      // the clear centreline before continuing past that corner.
      const dx = next.x - t.pose.x,
        dy = next.y - t.pose.y

      const step = Math.min(
        1,
        (Math.max(next.speed, 1) * dt) / (Math.hypot(dx, dy) || 1),
      )

      const p = { ...next, x: t.pose.x + dx * step, y: t.pose.y + dy * step }

      if (t.actor.clearSidewalk(p.x, p.y)) return p

      return { ...next, x: t.pose.x, y: t.pose.y, speed: 0 }
    }

    return held
  }

  // Leave the walker's path clear even after the vehicle comes to rest.
  // On a turn its front corner can reach the pavement before its centre.
  function crossingBrake(
    t: Traveller,
    walker: WalkingBody,
    cruise: number,
    speed: number,
  ) {
    const normal = 2.5
    const stopping = (speed * speed) / (2 * normal)

    if (stopping < 0.1 || walker.clock == null || !walker.offset) return normal

    const crossing = [walker.pose]
    const [dx, dy] = walker.offset

    for (let tick = 1; tick <= 12; tick++) {
      const p = walker.actor.pose(walker.clock + tick * 0.3)

      if (p.hidden || p.indoor) break

      crossing.push({ ...p, x: p.x + dx, y: p.y + dy })
    }

    const steps = Math.ceil(stopping / 0.35)

    for (let i = 1; i <= steps; i++) {
      const distance = (stopping * i) / steps
      const vehicle = t.actor.pose(t.clock + distance / cruise)

      if (crossing.some((p) => bodiesMeet(vehicle, t.size, p, walker.size))) {
        const room = Math.max(0.1, distance - stopping / steps - 0.35)

        return Math.min(6, (speed * speed) / (2 * room))
      }
    }

    return normal
  }

  // Apply the tightest speed limit to the journey clock shared by the chassis
  // and its riders. A stationary vehicle stays at its place in the queue.
  function advanceVehicle(
    t: Traveller,
    next: CampusPose,
    blocker: WalkingBody | null | false | undefined,
    pace: Pace<WalkingBody> | null,
    dt: number,
  ) {
    if (t.actor.kind === 'student' || next.hidden || !(next.speed > 0))
      return false

    const pedestrian =
      blocker &&
      ['student', 'runner', 'player', 'rider'].includes(blocker.actor.kind)

    const limited = pace?.blocker

    const cruise = t.cruiseLimit ?? Infinity

    if (blocker ? !pedestrian : !limited && !t.braking && next.speed <= cruise)
      return false

    const before = t.pose.speed

    const free = pedestrian
      ? Math.max(0, before - crossingBrake(t, blocker, next.speed, before) * dt)
      : Math.min(next.speed, before + takeoffAcceleration * dt)

    const speed = Math.min(
      next.speed,
      free,
      Math.max(before - 2.5 * dt, Math.min(cruise, pace?.limit ?? Infinity)),
    )

    t.braking = Boolean(pedestrian || speed < next.speed)

    const distance = (dt * (before + speed)) / 2

    if (!distance) return false

    // The timetable itself can accelerate out of a stop or brake into a bend.
    // Solve its distance integral for the fraction of this tick actually used.
    const initial = t.actor.pose(t.clock).speed
    const acceleration = (next.speed - initial) / dt

    const endSpeed = Math.sqrt(
      Math.max(0, initial ** 2 + 2 * acceleration * distance),
    )

    const step = Math.min(dt, (2 * distance) / (initial + endSpeed))
    const p = shiftedPose(t.overtake, t.actor.pose(t.clock + step))

    if (pedestrian && (!safeStep(t, p) || junctionBlocker(t, p))) return false
    // The timetable's next pose can be clear beyond a bend while a slower
    // turn brings the actual front corner onto someone still at the kerb.
    if (!blocker && pace && step < dt) {
      const body = occupied(t, p)

      if (body) {
        pace.blocker = body
        pace.activity = 'yielding'

        return false
      }
    }

    t.clock += step
    t.waited = 0
    t.pose = { ...p, speed }
    if (
      pedestrian ||
      (limited && (pace.activity === 'yielding' || speed === 0))
    ) {
      t.pose.activity = pedestrian ? 'yielding' : pace?.activity
      t.pose.waitingFor = (blocker || limited)?.actor.id
      t.pose.waiting = speed === 0
    }

    return true
  }

  let lastCivil: number | undefined

  // A paused clock jump has no physics ticks to dispatch a new shift. Restore
  // eligible travellers on their seeded journeys after the clock settles.
  function restoreShift(t: Traveller, civil: number, time: number) {
    const scheduled =
      t.actor.lineNumber &&
      t.actor.kind === 'shuttle' &&
      t.actor.entryClock != null

    const clock = scheduled
      ? (hourOfDay(civil) - simulationStartHour) * 15 -
        (firstDepartureClock(t.actor, civil) - (t.actor.entryClock ?? 0))
      : time

    if (scheduled && clock < (t.actor.entryClock ?? 0)) return

    const p = t.actor.pose(clock)

    if (!canDepart(t.actor, civil, p)) return
    if (occupied(t, p)) return

    t.queuedAt = undefined
    t.awaitingEntry = false
    t.clock = clock
    t.stopover = null
    t.offDuty = false
    t.waited = 0
    t.pose = p
  }

  function standDown(t: Traveller, reset = false, civil = simulationStartHour) {
    if (t.pose.remainingLayover != null) t.clock += t.pose.remainingLayover
    else if (reset && t.actor.entryClock != null) t.clock = t.actor.entryClock

    t.queuedAt = undefined
    t.braking = false
    t.awaitingEntry = false
    t.offDuty = true
    // A change in walking demand delays the next trip. Someone who has
    // reached an outdoor forecourt is still there until they walk away.
    if (!reset && t.actor.kind === 'student' && t.pose.activity === 'arrived') {
      t.stopover = t.actor.stopover?.(t.pose, civil)

      return
    }

    const origin = t.actor.pose(t.clock)

    t.stopover = null
    t.offset = [0, 0]
    t.yieldTo = null
    t.pose = {
      ...origin,
      speed: 0,
      hidden: true,
      activity: 'offDuty',
    }
  }

  return {
    at(
      time: number,
      civil = simulationStartHour + time / 15,
      restore = time === elapsed &&
        civil !== lastCivil &&
        lastCivil !== undefined,
    ) {
      // Callers supplying a wall clock can wrap from 23:59 to 00:00.
      // Keep the same trip and infer the date from elapsed simulation time.
      if (
        civil >= 0 &&
        civil < 24 &&
        lastCivil !== undefined &&
        time > elapsed
      ) {
        const expected = lastCivil + (time - elapsed) / 15

        civil += 24 * Math.max(0, Math.round((expected - civil) / 24))
      }

      const startCivil = civil - (time - elapsed) / 15

      // Change shifts at the requested wall time, including when physics is paused.
      if (
        restore ||
        lastCivil === undefined ||
        Math.abs(startCivil - lastCivil) > 0.18 ||
        (time === elapsed && lastCivil !== civil)
      ) {
        for (const t of neighbours.travellers()) {
          if (!admits(t.actor, startCivil)) {
            standDown(t, true)
            continue
          }
          if (restore && t.offDuty) restoreShift(t, startCivil, time)
          else if (
            (t.actor.cruise ||
              t.pose.secondsToDestination != null ||
              (t.actor.visit && (t.pose.distance ?? Infinity) < 1e-8)) &&
            !canDepart(t.actor, startCivil, t.pose)
          ) {
            standDown(t, true)
            continue
          }
          if (!t.offDuty && t.classVisit && t.pose.seated) {
            const activity = teachingActivity(
              bellAt(startCivil),
              t.actor.visit!.place,
            )

            t.pose = { ...t.pose, activity }
          }
        }

        sports.step(elapsed, 0, startCivil, space, true)

        space.board(0, true, startCivil)
      }

      lastCivil = civil
      // Subtracting decimal tick times can leave a fraction of a nanosecond.
      // A second collision decision there would restart a blocked walker’s wait.
      while (time - elapsed > 1e-9) {
        const dt = Math.min(0.15, time - elapsed)

        const clock = civil - (time - elapsed - dt) / 15
        const bell = bellAt(clock)
        const date = Math.floor(clock / 24)

        if (drivingDate !== date) {
          drivingDate = date
          for (const t of drivers) t.cruiseLimit = t.actor.cruiseForDay?.(date)
        }

        sports.step(elapsed + dt, dt, clock, space)

        const gateRequests = []

        for (const t of neighbours.travellers()) {
          if (t.awaitingEntry) {
            const origin = t.actor.pose(t.clock)

            if (occupied(t, origin)) continue

            t.awaitingEntry = false
            t.pose = origin
          }
          if (t.actor.service) {
            if (t.offDuty) {
              if (t.stopover) {
                const { arrival } = t.stopover

                const departing = canDepart(t.actor, clock, arrival)

                const leaving = departing || !t.stopover.open(clock)

                const p = t.stopover.step(dt, leaving, (p, actualFootstep) =>
                  safeStep(t, p, actualFootstep),
                )

                t.pose = p ?? { ...t.pose, speed: 0 }
                if (p !== arrival && !p?.joinedWalk) continue

                const centre = t.actor.pose(t.clock)

                t.offset = [p.x - centre.x, p.y - centre.y]
                t.stopover = departing
                  ? null
                  : t.actor.pauseOutside?.({ ...p, joinedWalk: false }, clock)
                if (t.stopover) continue
              }
              if (!canDepart(t.actor, clock, t.pose)) continue

              if (
                t.actor.kind !== 'car' &&
                (t.actor.kind !== 'student' || t.pose.hidden)
              ) {
                const origin = t.actor.pose(t.clock + dt)

                if (!origin.hidden && blocked(t, origin)) continue
              }

              t.offDuty = false
            } else if (
              (t.pose.hidden ||
                (t.pose.waiting &&
                  !t.pose.road &&
                  !t.pose.waitingFor &&
                  (!t.actor.visit || t.pose.distance === 0)) ||
                (t.actor.kind === 'cycle' && (t.pose.distance ?? 0) < 2)) &&
              !(t.pose.secondsToDestination != null
                ? canDepart(t.actor, clock, t.pose)
                : admits(t.actor, clock, t.pose.secondsToSeat))
            ) {
              standDown(t, false, clock)
              continue
            } else if (
              t.actor.cruise &&
              t.pose.hidden &&
              !canDepart(t.actor, clock, t.pose)
            ) {
              standDown(t, true)
              continue
            }
          }
          if (backUp(t, dt)) continue

          const lesson = t.classVisit
            ? teachingActivity(bell, t.actor.visit!.place)
            : undefined

          if (t.actor.visit && !acceptsVisits(clock, t.actor.visit.place)) {
            // The displayed "yielding" pose can hide the journey's actual
            // direction. Read its clock to reverse once, even at a blocked door.
            t.clock += t.actor.returnDelay?.(t.actor.pose(t.clock)) ?? 0
          } else if (t.classVisit && t.pose.seated) {
            if (lesson === 'class' || lesson === 'shortBreak') {
              if (t.pose.activity !== lesson)
                t.pose = { ...t.pose, activity: lesson }

              continue
            }
            if (
              lesson === 'break' ||
              lesson === 'midday' ||
              lesson === 'supper'
            )
              t.clock += t.actor.returnDelay?.(t.pose) ?? 0
          }

          if (t.actor.kind === 'car') {
            const roadAt = t.pose.roadAlong ?? t.pose.distance

            if (
              t.overtake &&
              (t.pose.hidden ||
                roadAt == null ||
                roadAt >= t.overtake.end ||
                roadAt < t.overtake.start - 4 ||
                (t.pose.road ?? t.actor.path) !== t.overtake.road)
            )
              t.overtake = undefined
            if (!t.overtake && !t.pose.hidden)
              t.overtake = planPass(t, road, neighbours.vehicles(t.pose))
          }

          const proposed = shiftedPose(t.overtake, t.actor.pose(t.clock + dt))

          if (
            t.actor.service &&
            t.actor.kind === 'car' &&
            t.pose.hidden &&
            !proposed.hidden
          ) {
            // Count each physical entry, including a return after a layover
            // outside the map. A vehicle waiting outside holds no gate slot.
            const p = t.actor.path!.at(0)
            const key = Math.round(p.x / 6) + ',' + Math.round(p.y / 6)

            t.queuedAt ??= elapsed
            gateRequests.push({ t, nominal: proposed, key })
            continue
          }

          if (
            t.pose.atStopNumber &&
            (!proposed.atStopNumber ||
              (proposed.atStop ?? 0) > shuttleDwell - doorTravel) &&
            space.holds(t)
          )
            continue

          const detour =
            t.actor.kind === 'student' && anticipateWalker(t, proposed, dt)

          const nominal = detour ? detour.nominal : proposed
          const advance = detour ? detour.step : dt

          const next = detour ? detour.pose : resumeLane(t, nominal, dt)

          const moved =
            next.x !== t.pose.x || next.y !== t.pose.y || next.h !== t.pose.h

          const pace: Pace<WalkingBody> | null =
            moved && t.actor.kind !== 'student' && next.speed > 0
              ? { limit: next.speed, blocker: null }
              : null

          const crossing =
            !next.hidden && moved && junctionBlocker(t, next, pace ?? undefined)

          const obstacle =
            !next.hidden && moved && (blocked(t, next, pace) || crossing)

          if (advanceVehicle(t, next, obstacle, pace, dt)) continue

          const blocker = obstacle || pace?.blocker

          if (
            blocker &&
            t.actor.kind === 'student' &&
            onFoot(blocker) &&
            !nominal.indoor &&
            !nominal.entrance
          ) {
            const remaining = nominal.waiting ? 0 : nominal.secondsToDestination

            // A crowd can fill the last metres of a forecourt. Check how far
            // the journey still goes as well as the distance from the actual
            // standing spot to the destination, before turning there.
            if (
              remaining != null &&
              (nominal.waiting ||
                (nominal.speed > 0 &&
                  remaining * nominal.speed <= arrivalRadius)) &&
              (!t.actor.canWaitAt || t.actor.canWaitAt(t.pose.x, t.pose.y)) &&
              (nominal.waiting || (blocker.pose.speed < 0.1 && t.waited > 0.6))
            ) {
              const rest = nominal.waiting
                ? nominal
                : t.actor.pose(t.clock + advance + remaining + 0.00001)

              if (
                rest.activity === 'arrived' &&
                rest.waiting &&
                Math.hypot(rest.x - t.pose.x, rest.y - t.pose.y) < arrivalRadius
              ) {
                t.offset = [t.pose.x - rest.x, t.pose.y - rest.y]
                t.pose = { ...rest, x: t.pose.x, y: t.pose.y, h: t.pose.h }
                t.clock += advance + (nominal.waiting ? 0 : remaining + 0.00001)
                t.waited = 0
                continue
              }
            }
          }
          if (blocker) {
            t.waited += dt
            if (
              t.actor.kind === 'student' &&
              !next.indoor &&
              !next.entrance &&
              t.waited >= 0.8
            )
              blocker.stopover?.yieldPassage?.(t.pose, next, t.size[1])

            const chain = t.waited > 1.2 && blocker && waitChain(blocker, t)

            const rank = reversePriority[t.actor.kind]

            const vehicleYields =
              rank &&
              !t.pose.atStopNumber &&
              chain &&
              chain.every((other) => {
                const otherRank = reversePriority[other.actor.kind]

                // Keep the coach still while a pedestrian is already walking
                // around its body. Backing up moves the obstacle beside them.
                if (!otherRank) return t.actor.kind === 'car'

                return (
                  rank > otherRank ||
                  (rank === otherRank && t.actor.id > other.actor.id)
                )
              })

            const walkersOnly =
              chain && chain.every((other) => other.actor.kind === 'student')

            const parallel =
              walkersOnly &&
              chain.length === 1 &&
              Math.cos(t.pose.h - blocker.pose.h) > 0.8

            const behind =
              parallel &&
              (blocker.pose.x - t.pose.x) * Math.cos(t.pose.h) +
                (blocker.pose.y - t.pose.y) * Math.sin(t.pose.h) >
                0

            const walkerYields =
              t.actor.kind === 'student' &&
              t.waited > 2.5 &&
              !t.pose.indoor &&
              !t.pose.ramp &&
              walkersOnly &&
              (parallel
                ? behind
                : chain.every((other) => t.actor.id > other.actor.id))

            // If there is no room between two vehicles, the walker can return
            // along the crossing to the pavement and wait for it to clear.
            const returnToKerb =
              t.actor.kind === 'student' &&
              !t.pose.indoor &&
              !t.pose.ramp &&
              t.waited > 6 &&
              chain &&
              !onFoot(blocker)

            if (vehicleYields || walkerYields || returnToKerb) {
              t.yieldTo = {
                vehicle: blocker,
                clock: blocker.clock ?? 0,
                backed: 0,
                wait: 0,
              }
              t.waited = 0
              if (backUp(t, dt)) continue
            }
            if (
              t.actor.kind === 'student' &&
              nominal.speed > 0 &&
              (onFoot(blocker) || blocker.pose.speed === 0) &&
              stepAside(t, blocker, dt)
            )
              continue

            t.pose = {
              ...t.pose,
              activity: obstacle ? 'yielding' : pace?.activity,
              waitingFor: blocker.actor.id,
              speed: 0,
              waiting: true,
            }
            continue
          }

          if (detour || t.offset[0] || t.offset[1]) {
            t.offset = [next.x - nominal.x, next.y - nominal.y]
          }

          t.waited = 0
          t.clock += advance
          t.pose =
            t.classVisit && next.seated ? { ...next, activity: lesson } : next
        }

        dispatch(gateRequests, dt)
        space.board(dt, false, clock)
        elapsed = Math.min(time, elapsed + dt)
      }

      return travellers.map(
        (t, i) =>
          sports.positions.get(i) ?? space.pose(t) ?? t.actor.pose(time, civil),
      )
    },
  }
}
