import { walkingSpace } from './walking-space'
import { sportSessions } from './sport-session'
import { classInSession, venueKind, venueOpen } from './venues'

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

  const road = travellers.filter((t) => t.size)
  const byId = new Map(travellers.map((t) => [t.actor.id, t]))
  const fixed = (t) => !['car', 'student'].includes(t.actor.kind)
  const start = road.filter(fixed)

  // Move people to a clear starting point on their own route if phase offsets
  // from independent routes happen to place them on top of an existing vehicle.
  for (const t of road.filter((t) => !fixed(t))) {
    for (
      let n = 0;
      n < 90 && start.some((o) => bodiesMeet(t.pose, t.size, o.pose, o.size));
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

  function blocked(t, next) {
    const pedestrian = space.crossing(t, next)

    if (pedestrian) return pedestrian

    for (const other of road) {
      if (other === t) continue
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
      if (
        t.actor.kind !== 'student' &&
        Math.abs(next.x - other.pose.x) < 16 &&
        Math.abs(next.y - other.pose.y) < 16
      ) {
        // Leave room to clear the junction, including the sweep of the tail.
        // A waiting vehicle stays back from the other lane's turning path.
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
      } else {
        const approach = other.actor.pose(other.clock + 1.2)

        if (
          !bodiesMeet(t.pose, t.size, approach, other.size) &&
          bodiesMeet(next, t.size, approach, other.size)
        )
          return other
      }
    }

    return null
  }

  function safeStep(t, p) {
    if (t.actor.clearSidewalk && !t.actor.clearSidewalk(p.x, p.y)) return false

    return (
      !space.blocks(t, p) &&
      !road.some((other) => {
        if (
          other === t ||
          Math.hypot(p.x - other.pose.x, p.y - other.pose.y) > 9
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
    const heading = walker ? nominal.h : blocker.pose.h

    const dx = -Math.sin(heading),
      dy = Math.cos(heading)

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

      if (Math.hypot(sx, sy) > (walker ? 1.5 : 4)) continue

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
        !road.some((o) => o !== t && bodiesMeet(p, t.size, o.pose, o.size))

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

  return {
    at(time, hour = (10 + time / 15) % 24) {
      while (elapsed < time) {
        const dt = Math.min(0.15, time - elapsed)

        const clock = (((hour - (time - elapsed - dt) / 15) % 24) + 24) % 24
        const open = venueOpen(clock)

        sports.step(elapsed + dt, dt, clock, space)

        for (const t of road) {
          if (backUp(t, dt)) continue
          if (t.classVisit && t.pose.seated) {
            if (classInSession(clock)) continue

            // Leave at the bell. The unused dwell is at the same chair.
            t.clock += Math.max(0, 13 - t.pose.atStop)
          }

          const nominal = t.actor.pose(t.clock + dt)
          const next = resumeLane(t, nominal, dt)

          const visit = t.actor.visit

          const waitingForVenue =
            visit &&
            !open &&
            !next.returning &&
            (t.pose.activity === 'closed' ||
              (next.ramp > 0 && !(t.pose.ramp > 0)))

          const moved =
            next.x !== t.pose.x || next.y !== t.pose.y || next.h !== t.pose.h

          const blocker = moved && blocked(t, next)

          if (waitingForVenue || blocker) {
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
              activity: waitingForVenue ? 'closed' : 'yielding',
              waitingFor: blocker?.actor?.id,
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
          t.pose = next
        }

        space.board()
        elapsed = Math.min(time, elapsed + dt)
      }

      return travellers.map(
        (t, i) =>
          sports.positions.get(i) ?? space.pose(t) ?? t.actor.pose(time),
      )
    },
  }
}
