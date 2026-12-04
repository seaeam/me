import { admits, canDepart } from './attendance'
import { followingSpeed, safeSpeed, limitPace } from './car-following'
import { walkingSpace } from './walking-space'
import { outdoorSportsOpen, sportSessions } from './sport-session'
import { approachDistance, sweptLane } from './junction-clearance'
import { acceptsVisits, venueKind } from './venues'
import {
  bellAt,
  hourOfDay,
  simulationStartHour,
  teachingActivity,
} from './teaching-day'
import { doorTravel, shuttleDwell } from './shuttle-stop'

// Reserve the actual oriented body at each step, including the tail of a bus.
// Waiting changes that traveller's journey clock. Passengers use their bus's
// clock, so an on-board rider cannot leave a vehicle held at a crossing.
const bodies = {
  shuttle: [5.75, 1.38],
  van: [2.65, 1.12],
  car: [2.2, 1.02],
  cycle: [0.96, 0.35],
  student: [0.31, 0.31],
}

export function bodiesMeet(a, sizeA, b, sizeB) {
  const dx = b.x - a.x,
    dy = b.y - a.y

  const range = sizeA[0] + sizeA[1] + sizeB[0] + sizeB[1]

  if (Math.abs(dx) > range || Math.abs(dy) > range) return false

  const ax = Math.cos(a.h),
    ay = Math.sin(a.h),
    bx = Math.cos(b.h),
    by = Math.sin(b.h)

  const along = Math.abs(ax * bx + ay * by),
    cross = Math.abs(ax * by - ay * bx)

  return (
    Math.abs(dx * ax + dy * ay) <
      sizeA[0] + along * sizeB[0] + cross * sizeB[1] &&
    Math.abs(dy * ax - dx * ay) <
      sizeA[1] + cross * sizeB[0] + along * sizeB[1] &&
    Math.abs(dx * bx + dy * by) <
      sizeB[0] + along * sizeA[0] + cross * sizeA[1] &&
    Math.abs(dy * bx - dx * by) < sizeB[1] + cross * sizeA[0] + along * sizeA[1]
  )
}

export function trafficController(actors) {
  const sports = sportSessions(actors)

  const travellers = actors.map((actor) => ({
    actor,
    clock: 0,
    offset: [0, 0],
    waited: 0,
    pose: actor.pose(0),
    size: bodies[actor.kind],
    classVisit: actor.visit && venueKind(actor.visit.place) === 'class',
  }))

  const road = travellers
    .filter((t) => t.size)
    .sort(
      (a, b) =>
        Number(b.actor.kind === 'student') - Number(a.actor.kind === 'student'),
    )

  const byId = new Map(travellers.map((t) => [t.actor.id, t]))
  const fixed = (t) => !['car', 'student'].includes(t.actor.kind)
  const start = []

  // Move people to a clear starting point on their own route if phase offsets
  // from independent routes happen to place them on top of an existing vehicle.
  for (const t of [...road.filter(fixed), ...road.filter((t) => !fixed(t))]) {
    for (
      let n = 0;
      n < 90 &&
      !t.pose.hidden &&
      start.some(
        (o) => !o.pose.hidden && bodiesMeet(t.pose, t.size, o.pose, o.size),
      );
      n++
    ) {
      t.clock += 0.7
      t.pose = t.actor.pose(t.clock)
    }

    start.push(t)
  }

  const space = walkingSpace(travellers, road, byId, bodiesMeet)

  space.board()

  let elapsed = 0

  // A loop can involve several vehicles and walkers. Only the participants
  // may release an advance reservation. Actual bodies always keep priority.
  function waitChain(other, target) {
    if (!other.pose.waitingFor) return null

    const chain = [other]
    let next = byId.get(other.pose.waitingFor)

    while (next && !chain.includes(next)) {
      if (next === target) return chain

      chain.push(next)
      next = byId.get(next.pose.waitingFor)
    }

    return null
  }

  function blocked(t, next, pace) {
    const pedestrian = space.crossing(t, next)

    if (pedestrian) return pedestrian

    for (const other of road) {
      if (other === t || other.pose.hidden) continue
      if (
        t.actor.kind !== 'student' &&
        other.actor.kind === 'student' &&
        !other.pose.indoor &&
        Math.hypot(next.x - other.pose.x, next.y - other.pose.y) < 22
      ) {
        for (const lead of [0.45, 0.9, 1.35, 1.8, 2.25, 2.7, 3.15]) {
          const person = other.actor.pose(other.clock + lead)
          const vehicle = t.actor.pose(t.clock + lead)

          if (
            !person.hidden &&
            !vehicle.hidden &&
            bodiesMeet(vehicle, t.size, person, other.size)
          )
            return other
        }
      }
      if (bodiesMeet(next, t.size, other.pose, other.size)) {
        const walkers =
          t.actor.kind === 'student' && other.actor.kind === 'student'

        const separation = (p) =>
          Math.hypot(p.x - other.pose.x, p.y - other.pose.y)

        // Two people turning shoulder-to-shoulder can overlap the clearance
        // margins. Let the one already moving away open the gap.
        if (
          walkers &&
          separation(next) > 0.58 &&
          separation(next) > separation(t.pose) &&
          !bodiesMeet(next, [0.25, 0.22], other.pose, [0.25, 0.22])
        )
          continue

        return other
      }
      // At a junction the traveller already waiting for us has ceded passage.
      // Its occupied body still wins the contact test above.
      if (
        other.pose.waitingFor &&
        Math.abs(next.x - other.pose.x) < 16 &&
        Math.abs(next.y - other.pose.y) < 16 &&
        waitChain(other, t)
      )
        continue
      if (t.actor.kind !== 'student' && other.actor.kind !== 'student') {
        const limit = followingSpeed(t, other)

        if (limit != null) {
          if (pace) limitPace(pace, limit, other, 'queued')
          else if (limit < next.speed) return other

          continue
        }
      }
      if (
        t.actor.kind !== 'student' &&
        Math.abs(next.x - other.pose.x) < 16 &&
        Math.abs(next.y - other.pose.y) < 16
      ) {
        // Leave room to clear the junction, including the sweep of the tail.
        // A waiting vehicle stays back from the other lane's turning path.
        const sameLane =
          other.actor.kind !== 'student' &&
          Math.cos(next.h - other.pose.h) > 0.9

        if (sameLane && other.pose.speed > 0) continue
        if (t.aheadClock !== t.clock) {
          t.aheadClock = t.clock
          t.ahead = Array.from({ length: 8 }, (_, i) =>
            t.actor.pose(t.clock + (i + 1) * 0.3),
          )
        }
        if (
          t.ahead.some((ahead) =>
            bodiesMeet(ahead, t.size, other.pose, other.size),
          )
        )
          return other
      }
      if (t.actor.kind !== 'student' || other.pose.speed === 0) continue
      // Only one walker anticipates a simultaneous crossing. Giving both
      // walkers the same duty to stop can leave them waiting for each other.
      if (other.actor.kind === 'student' && t.actor.id < other.actor.id)
        continue
      if (
        Math.abs(next.x - other.pose.x) > 15 ||
        Math.abs(next.y - other.pose.y) > 15
      )
        continue

      if (other.actor.kind === 'student') {
        // Wait before crossing the other person's swept path. Sampling just
        // its far end leaves diagonal walkers standing shoulder to shoulder.
        for (let step = 1; step <= 8; step++) {
          const ahead = other.actor.pose(other.clock + step * 0.3)

          if (
            !bodiesMeet(t.pose, t.size, ahead, other.size) &&
            bodiesMeet(next, t.size, ahead, other.size)
          )
            return other
        }
      }
    }

    return null
  }

  const junctions = new Map()
  const gateMeter = new Map()
  const laneBoxes = new WeakMap()

  function crossingBox(gate, path, size) {
    if (!laneBoxes.has(path)) laneBoxes.set(path, new Map())

    const lane = laneBoxes.get(path)

    if (!lane.has(gate)) lane.set(gate, new Map())

    const sizes = lane.get(gate)

    if (!sizes.has(size)) sizes.set(size, sweptLane(path, gate.distance, size))

    return sizes.get(size)
  }

  function junctionBlocker(t, next, pace) {
    const path = next.road ?? t.actor.path
    const gates = path?.junctions

    if (!gates?.length) return null

    const approaching = []
    const entry = approachDistance(t.size[0])
    const look = pace ? next.speed + next.speed ** 2 / 5 + 1 : 0

    for (const gate of gates) {
      const gap = gate.distance - (next.roadAlong ?? next.distance)

      if (gap > entry + look || gap < -6) continue

      if (!junctions.has(gate.key)) junctions.set(gate.key, new Map())

      const owners = junctions.get(gate.key)
      const box = crossingBox(gate, path, t.size)

      let conflict

      for (const [other, held] of owners) {
        if (other === t) continue

        const p = other.pose
        const toCentre = held.gate.distance - (p.roadAlong ?? p.distance)

        // A bus yielding inside the reserved approach still occupies it.
        // An opposing turn must leave room for its nose to move off again.
        if (
          p.hidden ||
          (p.road ?? other.actor.path) !== held.path ||
          toCentre < -7 ||
          toCentre > approachDistance(other.size[0]) + 1
        ) {
          owners.delete(other)
          continue
        }
        // A convoy using the same directed road edges is already separated by
        // its bumper gaps. Crossing and merging movements still need the box.
        if (
          (path === held.path && gate === held.gate) ||
          (gate.movement && gate.movement === held.gate.movement)
        )
          continue
        if (bodiesMeet(box, box.size, held.box, held.box.size)) {
          conflict = other
          break
        }
      }

      if (!conflict && gap > 4) {
        const exit = path.at(gate.distance + 8)

        conflict = road.find(
          (o) =>
            o !== t &&
            !o.pose.hidden &&
            o.pose.speed < 0.1 &&
            bodiesMeet(exit, [4.8, 1.25], o.pose, o.size),
        )
      }

      if (conflict) {
        const room =
          gate.distance - entry - (t.pose.roadAlong ?? t.pose.distance)

        if (!pace || !(room > 0)) return conflict

        limitPace(pace, safeSpeed(room - 0.2, 0), conflict, 'yielding')
      } else if (gap <= entry) approaching.push({ owners, box, gate })
    }

    // Acquire adjacent junctions together, once their exits are clear.
    for (const { owners, box, gate } of approaching)
      owners.set(t, { box, gate, path })

    return null
  }

  function admission(t, clock) {
    if (!canDepart(t.actor, clock, t.pose)) return false
    if (t.actor.kind !== 'car') return true

    const p = t.actor.path.at(0),
      key = Math.round(p.x / 6) + ',' + Math.round(p.y / 6)

    if (elapsed < (gateMeter.get(key) ?? 0)) return false

    const gates = t.actor.path.junctions ?? []

    for (const g of gates) {
      // Meter a new car outside the map when several waiting vehicles
      // already need the same downstream crossing.
      const at = t.actor.path.at(g.distance)
      let queue = 0

      for (const o of road)
        if (
          o !== t &&
          o.actor.kind !== 'student' &&
          o.pose.waitingFor &&
          !o.pose.hidden &&
          Math.hypot(at.x - o.pose.x, at.y - o.pose.y) < 18 &&
          ++queue >= 2
        )
          return false
    }

    return true
  }

  function safeStep(t, p) {
    if (t.actor.clearSidewalk && !t.actor.clearSidewalk(p.x, p.y)) return false

    return (
      !space.blocks(t, p) &&
      !road.some((other) => {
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
        if (bodiesMeet(p, t.size, other.pose, other.size)) return true

        return (
          other.actor.kind !== 'student' &&
          other.pose.speed > 0 &&
          bodiesMeet(p, t.size, other.actor.pose(other.clock + 0.5), other.size)
        )
      })
    )
  }

  function stepAside(t, blocker, dt) {
    const nominal = t.actor.pose(t.clock)

    if (nominal.indoor || nominal.ramp > 0) return false

    const [ox, oy] = t.offset
    const walker = blocker.actor.kind === 'student'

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
      ? 1.5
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

    const sides = walker
      ? Math.hypot(ox, oy) > 0.05
        ? [Math.sign(ox * dx + oy * dy) || 1]
        : [1, -1]
      : Math.hypot(ox, oy) > 0.05
        ? [Math.sign(ox * dx + oy * dy) || away]
        : [away, -away]

    for (const side of sides) {
      const sx = ox + side * dx * dt,
        sy = oy + side * dy * dt

      if (Math.hypot(sx, sy) > clearance) continue

      const p = {
        ...nominal,
        x: nominal.x + sx,
        y: nominal.y + sy,
        speed: 1,
        activity: 'yielding',
      }

      if (!safeStep(t, p)) continue

      t.offset = [sx, sy]
      t.pose = p

      return true
    }

    return false
  }

  // If two turning vehicles reach each other's swept body before either
  // clears the junction, one reverses along its own lane and gives way.
  function backUp(t, dt) {
    const turn = t.yieldTo

    if (!turn) return false
    if (
      turn.vehicle.clock > turn.clock + 2 ||
      (turn.backed >= 7 && turn.wait > 6)
    ) {
      t.yieldTo = null

      return false
    }

    turn.wait += dt
    if (turn.backed < 7) {
      const rewind = Math.min(t.clock, dt * 0.4)
      const raw = t.actor.pose(t.clock - rewind)
      const p = { ...raw, x: raw.x + t.offset[0], y: raw.y + t.offset[1] }

      const free =
        (!t.actor.clearSidewalk || t.actor.clearSidewalk(p.x, p.y)) &&
        !space.blocks(t, p) &&
        !road.some(
          (o) =>
            o !== t && !o.pose.hidden && bodiesMeet(p, t.size, o.pose, o.size),
        )

      if (free) {
        turn.backed += Math.hypot(p.x - t.pose.x, p.y - t.pose.y)
        t.clock -= rewind
        t.pose = {
          ...p,
          activity: t.actor.kind === 'student' ? 'yielding' : 'givingWay',
          speed: p.speed * 0.4,
          waitingFor: turn.vehicle.actor.id,
        }

        return true
      }
    }
    if (turn.wait > 8) {
      t.yieldTo = null

      return false
    }

    t.pose = {
      ...t.pose,
      speed: 0,
      activity: 'yielding',
      waitingFor: turn.vehicle.actor.id,
    }

    return true
  }

  function resumeLane(t, next, dt) {
    const [ox, oy] = t.offset,
      distance = Math.hypot(ox, oy)

    if (!distance) return next

    const factor = Math.max(0, 1 - (dt * 0.75) / distance)

    const sx = ox * factor,
      sy = oy * factor

    const closer = { ...next, x: next.x + sx, y: next.y + sy }

    if (safeStep(t, closer) && !blocked(t, closer)) return closer

    return { ...next, x: next.x + ox, y: next.y + oy }
  }

  // Leave the walker's path clear even after the vehicle comes to rest.
  // On a turn its front corner can reach the pavement before its centre.
  function crossingBrake(t, walker, cruise, speed) {
    const normal = 2.5
    const stopping = (speed * speed) / (2 * normal)

    if (stopping < 0.1 || walker.clock == null) return normal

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
  function advanceVehicle(t, next, blocker, pace, dt) {
    if (t.actor.kind === 'student' || next.hidden || !(next.speed > 0))
      return false

    const pedestrian =
      blocker &&
      ['student', 'runner', 'player', 'rider'].includes(blocker.actor.kind)

    const limited = pace?.blocker

    if (blocker ? !pedestrian : !limited && !t.braking) return false

    const before = t.pose.speed

    const free = pedestrian
      ? Math.max(0, before - crossingBrake(t, blocker, next.speed, before) * dt)
      : Math.min(next.speed, before + 1.6 * dt)

    const speed = Math.min(
      next.speed,
      limited ? Math.min(free, Math.max(before - 2.5 * dt, pace.limit)) : free,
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
    const p = t.actor.pose(t.clock + step)

    if (pedestrian && (!safeStep(t, p) || junctionBlocker(t, p))) return false

    t.clock += step
    t.waited = 0
    t.pose = { ...p, speed }
    if (
      pedestrian ||
      (limited && (pace.activity === 'yielding' || speed === 0))
    ) {
      t.pose.activity = pedestrian ? 'yielding' : pace.activity
      t.pose.waitingFor = (blocker || limited).actor.id
      t.pose.waiting = speed === 0
    }

    return true
  }

  let lastCivil

  // A paused clock jump has no physics ticks to dispatch a new shift. Restore
  // eligible travellers on their seeded journeys after the clock settles.
  function restoreShift(t, civil, time) {
    const scheduled = t.actor.lineNumber && t.actor.kind === 'shuttle'

    const clock = scheduled
      ? (hourOfDay(civil) - simulationStartHour) * 15
      : time

    if (scheduled && clock < t.actor.entryClock) return

    const p = t.actor.pose(clock)

    if (!canDepart(t.actor, civil, p)) return
    if (
      !p.hidden &&
      (space.blocks(t, p) ||
        road.some(
          (other) =>
            other !== t &&
            !other.pose.hidden &&
            bodiesMeet(p, t.size, other.pose, other.size),
        ))
    )
      return

    t.clock = clock
    t.offDuty = false
    t.waited = 0
    t.pose = p
  }

  function standDown(t, reset = false) {
    if (t.pose.remainingLayover != null) t.clock += t.pose.remainingLayover
    else if (reset && t.actor.entryClock != null) t.clock = t.actor.entryClock

    t.braking = false
    t.offDuty = true
    t.offset = [0, 0]
    t.yieldTo = null
    t.pose = {
      ...t.actor.pose(t.clock),
      speed: 0,
      hidden: true,
      activity: 'offDuty',
    }
  }

  return {
    at(
      time,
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
      const startHour = hourOfDay(startCivil)

      // Change shifts at the requested wall time, including when physics is paused.
      if (
        restore ||
        lastCivil === undefined ||
        Math.abs(startCivil - lastCivil) > 0.18 ||
        (time === elapsed && lastCivil !== civil)
      ) {
        for (const t of road) {
          if (!admits(t.actor, startCivil)) {
            standDown(t, true)
            continue
          }
          if (restore && t.offDuty) restoreShift(t, startCivil, time)
          else if (t.actor.cruise && !canDepart(t.actor, startCivil, t.pose)) {
            standDown(t, true)
            continue
          }
          if (!t.offDuty && t.classVisit && t.pose.seated) {
            const activity = teachingActivity(
              bellAt(startCivil),
              t.actor.visit.place,
            )

            t.pose = { ...t.pose, activity }
          }
        }

        if (!outdoorSportsOpen(startHour))
          sports.step(elapsed, 0, startHour, space, true)

        space.board(0, true)
      }

      lastCivil = civil
      // Subtracting decimal tick times can leave a fraction of a nanosecond.
      // A second collision decision there would restart a blocked walker’s wait.
      while (time - elapsed > 1e-9) {
        const dt = Math.min(0.15, time - elapsed)

        const clock = civil - (time - elapsed - dt) / 15
        const bell = bellAt(clock)

        sports.step(elapsed + dt, dt, hourOfDay(clock), space)

        for (const t of road) {
          if (t.actor.service) {
            if (t.offDuty) {
              if (!admission(t, clock)) continue

              const origin = t.actor.pose(t.clock + dt)

              if (!origin.hidden && blocked(t, origin)) continue

              if (t.actor.kind === 'car') {
                const p = t.actor.path.at(0)

                gateMeter.set(
                  Math.round(p.x / 6) + ',' + Math.round(p.y / 6),
                  elapsed + 2.5,
                )
              }

              t.offDuty = false
            } else if (
              !admits(t.actor, clock) &&
              (t.pose.hidden ||
                (t.pose.waiting &&
                  !t.pose.road &&
                  !t.pose.waitingFor &&
                  (!t.actor.visit || t.pose.distance === 0)) ||
                (t.actor.kind === 'cycle' && (t.pose.distance ?? 0) < 2))
            ) {
              standDown(t)
              continue
            } else if (
              t.actor.cruise &&
              t.pose.hidden &&
              !admission(t, clock)
            ) {
              standDown(t, true)
              continue
            }
          }
          if (backUp(t, dt)) continue

          const lesson =
            t.classVisit && teachingActivity(bell, t.actor.visit.place)

          if (t.actor.visit && !acceptsVisits(clock, t.actor.visit.place)) {
            // The displayed "yielding" pose can hide the journey's actual
            // direction. Read its clock to reverse once, even at a blocked door.
            const p = t.actor.pose(t.clock)

            if (p.seated) t.clock += Math.max(0, 13 - p.atStop)
            else if (!p.returning && !p.waiting)
              t.clock += 13 + (2 * (t.actor.path.length - p.distance)) / 1.52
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
              t.clock += Math.max(0, 13 - t.pose.atStop)
          }

          const nominal = t.actor.pose(t.clock + dt)

          if (
            t.pose.atStopNumber &&
            (!nominal.atStopNumber ||
              nominal.atStop > shuttleDwell - doorTravel) &&
            space.holds(t)
          )
            continue

          const next = resumeLane(t, nominal, dt)

          const moved =
            next.x !== t.pose.x || next.y !== t.pose.y || next.h !== t.pose.h

          const pace =
            moved && t.actor.kind !== 'student' && next.speed > 0
              ? { limit: next.speed, blocker: null }
              : null

          const obstacle =
            !next.hidden &&
            moved &&
            (blocked(t, next, pace) || junctionBlocker(t, next, pace))

          if (advanceVehicle(t, next, obstacle, pace, dt)) continue

          const blocker = obstacle || pace?.blocker

          if (blocker) {
            t.waited += dt

            const chain = t.waited > 1.2 && blocker && waitChain(blocker, t)

            const carYields =
              t.actor.kind === 'car' &&
              chain &&
              chain.every(
                (other) =>
                  other.actor.kind !== 'car' || t.actor.id > other.actor.id,
              )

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

            if (carYields || walkerYields) {
              t.yieldTo = {
                vehicle: blocker,
                clock: blocker.clock,
                backed: 0,
                wait: 0,
              }
              t.waited = 0
              if (backUp(t, dt)) continue
            }
            if (
              t.waited >= 1.2 &&
              t.actor.kind === 'student' &&
              blocker &&
              (blocker.actor.kind === 'student' || blocker.pose.speed === 0) &&
              stepAside(t, blocker, dt)
            )
              continue

            t.pose = {
              ...t.pose,
              activity: obstacle ? 'yielding' : pace.activity,
              waitingFor: blocker.actor.id,
              speed: 0,
              waiting: true,
            }
            continue
          }

          if (t.offset[0] || t.offset[1]) {
            t.offset = [next.x - nominal.x, next.y - nominal.y]
          }

          t.waited = 0
          t.clock += dt
          t.pose =
            t.classVisit && next.seated ? { ...next, activity: lesson } : next
        }

        space.board(dt)
        elapsed = Math.min(time, elapsed + dt)
      }

      return travellers.map(
        (t, i) =>
          sports.positions.get(i) ?? space.pose(t) ?? t.actor.pose(time),
      )
    },
  }
}
