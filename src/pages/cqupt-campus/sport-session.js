// One clock per court keeps the ball and its players on the same play when
// weather suspends a game. Everyone returns to the point where play stopped.
export function showerWindow(time) {
  const cycle = Math.floor(time / 360)
  const start = cycle * 360 + 98 + ((cycle * 67) % 87)

  return { start, end: start + 62 }
}

export function outdoorSportsOpen(hour) {
  return hour >= 7 && hour < 21
}

export function sportSessions(actors) {
  const walkSpeed = 1.6
  const groups = new Map()
  const fieldCounts = new Map()

  for (const [i, actor] of actors.entries()) {
    if (!actor.sport) continue

    // Basketball needs one shared play clock. Each runner can restart a lap
    // as soon as they reach their own lane.
    const key = actor.kind === 'runner' ? actor : actor.sport

    if (!groups.has(key))
      groups.set(key, {
        people: [],
        playTime: 0,
        away: false,
        ball: null,
      })

    const group = groups.get(key)

    if (actor.kind === 'ball') group.ball = { actor, i }
    else {
      const field = actor.sport.field ?? actor.sport
      const slot = (fieldCounts.get(field) ?? 0) + 1

      fieldCounts.set(field, slot)
      group.people.push({ actor, i, slot, path: null, along: 0 })
    }
  }

  const positions = new Map()

  function step(time, dt, hour, space, seekHome = false) {
    const { start, end } = showerWindow(time)
    const play = outdoorSportsOpen(hour) && !(time >= start - 22 && time < end)

    for (const group of groups.values()) {
      if (seekHome && !group.away) group.playTime = 0
      if (!group.away) group.playTime += dt

      let ball = group.ball?.actor.pose(group.playTime)

      // Seeking a closed court also completes an airborne pass or shot.
      if (seekHome && !play && ball && !ball.carrier)
        for (let i = 0; i < 30 && !ball.carrier; i++) {
          group.playTime += 0.1
          ball = group.ball.actor.pose(group.playTime)
        }

      if (!group.away && !play && (!ball || ball.carrier)) {
        group.away = true
        group.soughtHome = false
        group.returning = false
        group.departure = time
        group.returnSeconds = 0
        for (const person of group.people) {
          const p = person.actor.pose(group.playTime)

          person.path = person.actor.sport.walk?.([p.x, p.y], person.slot)
          person.along = 0
          person.wait = (person.slot - 1) * 0.85
          person.side = 0
          group.returnSeconds = Math.max(
            group.returnSeconds,
            (person.path?.length ?? 0) / walkSpeed,
          )
        }
      }
      if (!group.away) {
        for (const person of group.people) {
          const p = person.actor.pose(group.playTime)

          positions.set(person.i, p)
          space.place(person.i, p)
        }

        if (group.ball) positions.set(group.ball.i, ball)

        continue
      }

      const arrived = group.people.every(
        (p) => !p.path || p.along >= p.path.length,
      )

      if (seekHome) {
        group.soughtHome = true
        for (const person of group.people)
          person.along = person.path?.length ?? 0
      }

      // A basketball team also needs time for a possession after it arrives.
      const timeNeeded = group.returnSeconds + (group.ball ? 12 : 0)

      if (play && arrived && timeNeeded < (21 - hour) * 15)
        group.returning = true
      if (!play) group.returning = false

      let carrier

      for (const person of group.people) {
        const { path, actor } = person
        const original = actor.pose(group.playTime)

        if (!path) {
          const resting = {
            ...original,
            activity: group.soughtHome ? 'sheltering' : 'resting',
            hidden: group.soughtHome,
            walkingHome: !group.soughtHome,
            speed: 0,
            route: null,
          }

          positions.set(person.i, resting)
          space.place(person.i, resting)
          if (actor.id === ball?.carrier) carrier = resting

          continue
        }

        const wait = time < group.departure + person.wait
        const previous = person.along

        const along = wait
          ? previous
          : Math.max(
              0,
              Math.min(
                path.length,
                previous + (group.returning ? -1 : 1) * dt * walkSpeed,
              ),
            )

        const next = path.at(along)
        const last = positions.get(person.i) ?? original
        const nudge = dt * 0.85

        const sides = [
          Math.sign(person.side) * Math.max(0, Math.abs(person.side) - nudge),
          person.side,
          person.side + nudge,
          person.side - nudge,
        ]

        let p = last

        // Take a half-step to pass a walker. On the return trip move back
        // onto the court at the same point where this player stopped.
        for (const distance of [along, previous]) {
          const at = distance === along ? next : path.at(previous)
          let accepted = false

          for (const side of sides) {
            if (
              distance === previous &&
              !wait &&
              along !== previous &&
              Math.abs(side) <= Math.abs(person.side)
            )
              continue
            if (Math.abs(side) > 4) continue

            const lateral =
              side * Math.min(1, distance / 2, (path.length - distance) / 2)

            const candidate = {
              ...at,
              x: at.x - Math.sin(at.h) * lateral,
              y: at.y + Math.cos(at.h) * lateral,
            }

            const dx = candidate.x - last.x,
              dy = candidate.y - last.y

            if (path.entrance) {
              const { door, u, n, run, gate } = path.entrance

              const x = candidate.x - door[0],
                y = candidate.y - door[1]

              const forward = x * n[0] + y * n[1]

              if (
                Math.abs(x * u[0] + y * u[1]) < 0.7 &&
                forward >= -run &&
                forward <= 1.05
              ) {
                candidate.entrance = path.entrance.place.id
                candidate.entranceDistance = gate + forward
              }
            }

            candidate.h = dx || dy ? Math.atan2(dy, dx) : last.h
            if (
              !space.canWalk(person.i, {
                ...candidate,
                walkingHome: true,
                route: path,
                distance,
                returning: group.returning,
                speed: walkSpeed,
              })
            )
              continue

            person.side = side
            person.along = distance
            p = candidate
            accepted = true
            break
          }

          if (accepted) break
        }

        const home = person.along >= path.length

        const dx = p.x - last.x,
          dy = p.y - last.y

        const speed = dt > 0 ? Math.hypot(dx, dy) / dt : 0

        const pose = {
          ...p,
          speed,
          route: home ? null : path,
          distance: person.along,
          returning: group.returning,
          activity: home
            ? 'sheltering'
            : group.returning
              ? 'backToCourt'
              : wait
                ? 'packing'
                : 'homebound',
          venue: home
            ? path.destination || '宿舍'
            : wait
              ? original.venue
              : null,
          destination: home
            ? null
            : group.returning
              ? original.venue
              : path.destination,
          hidden: home && (group.soughtHome || !path.forecourt),
          forecourt: home && path.forecourt,
          walkingHome: true,
        }

        if (actor.id === ball?.carrier) {
          pose.carryBall = true
          carrier = pose
        }

        positions.set(person.i, pose)
        space.place(person.i, pose)
      }

      if (group.ball && carrier)
        positions.set(group.ball.i, {
          ...carrier,
          x:
            carrier.x + 0.25 * Math.cos(carrier.h) - 0.22 * Math.sin(carrier.h),
          y:
            carrier.y + 0.25 * Math.sin(carrier.h) + 0.22 * Math.cos(carrier.h),
          altitude: 0.95,
          activity: 'carryingBall',
          carrier: ball.carrier,
          route: null,
        })
      if (group.returning && group.people.every((p) => p.along === 0))
        group.away = false
    }
  }

  return { step, positions }
}
