import type { CampusActor, CampusPose } from '../traffic/actor-types'
import type { Doorway } from '../traffic/visit-types'
import type { routePassing } from '../traffic/pedestrian-passing'
import type { ShelterRoute } from './sports-types'
import { hourOfDay } from '../teaching-day'
import { practiceEnd } from '../sport-hours'
import { showerWindow } from '../campus-weather'

type SessionAthlete = {
  actor: CampusActor
  i: number
  slot: number
  path?: ShelterRoute | null
  along: number
  wait: number
  side: number
}
interface Session {
  people: SessionAthlete[]
  closing: ReturnType<typeof practiceEnd>
  playTime: number
  away: boolean
  ball: { actor: CampusActor; i: number } | null
  soughtHome: boolean
  returning: boolean
  departure: number
  returnSeconds: number
}
interface CourtSpace {
  place(i: number, pose: CampusPose): void
  canWalk(i: number, pose: CampusPose): boolean
  passing?: ReturnType<typeof routePassing>
}

export { showerWindow }

export function outdoorSportsOpen(hour: number) {
  return hour >= 7 && hour < 21
}

function stairPassingSpace(path: ShelterRoute, distance: number, toe: number) {
  if (!path.entrance) return 1

  // Taper the outdoor sidestep onto the stair. Keep enough of it to pass a
  // walker at the toe, and centre the two lanes again inside the lobby.
  const apron = Math.max(0, Math.min(1, (toe - distance) / 2))
  const lobby = Math.max(0, Math.min(1, path.threshold + 0.8 - distance))

  return lobby * (0.3 + 0.7 * apron)
}

export function sportSessions(actors: CampusActor[]) {
  const walkSpeed = 1.6
  const groups = new Map<object, Session>()
  const fieldCounts = new Map<object, number>()

  for (const [i, actor] of actors.entries()) {
    if (!actor.sport) continue

    // Basketball needs one shared play clock. Each runner can restart a lap
    // as soon as they reach their own lane.
    const key = actor.kind === 'runner' ? actor : actor.sport

    if (!groups.has(key))
      groups.set(key, {
        people: [],
        closing: practiceEnd(
          actor.kind === 'runner'
            ? actor.id
            : (actor.sport.field?.id ?? 'court') + '/' + actor.id,
          actor.worldSeed,
        ),

        playTime: 0,
        away: false,
        ball: null,
        soughtHome: false,
        returning: false,
        departure: 0,
        returnSeconds: 0,
      })

    const group = groups.get(key)!

    if (actor.kind === 'ball') group.ball = { actor, i }
    else {
      const field = actor.sport.field ?? actor.sport
      const slot = (fieldCounts.get(field) ?? 0) + 1

      fieldCounts.set(field, slot)
      group.people.push({
        actor,
        i,
        slot,
        path: null,
        along: 0,
        wait: 0,
        side: 0,
      })
    }
  }

  const positions = new Map<number, CampusPose>()
  const entering = new Map<Doorway, SessionAthlete>()
  const worldSeed = actors.find((actor) => actor.sport)?.worldSeed

  function step(
    time: number,
    dt: number,
    civil: number,
    space: CourtSpace,
    seekHome = false,
  ) {
    const hour = hourOfDay(civil)

    const { start, end } = showerWindow(time, civil, worldSeed)

    for (const group of groups.values()) {
      const closing = group.closing(civil)
      const play = closing > 0 && !(time >= start - 22 && time < end)

      if (seekHome && !group.away) group.playTime = 0
      if (!group.away) group.playTime += dt

      let ball = group.ball?.actor.pose(group.playTime, civil)

      // Seeking a closed court also completes an airborne pass or shot.
      if (seekHome && !play && group.ball && ball && !ball.carrier)
        for (let i = 0; i < 30 && !ball.carrier; i++) {
          group.playTime += 0.1
          ball = group.ball.actor.pose(group.playTime, civil)
        }

      if (!group.away && !play && (!ball || ball.carrier)) {
        group.away = true
        group.soughtHome = false
        group.returning = false
        group.departure = time
        group.returnSeconds = 0
        for (const person of group.people) {
          const p = person.actor.pose(group.playTime, civil)

          person.path = person.actor.sport?.walk?.([p.x, p.y], person.slot)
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
          const p = person.actor.pose(group.playTime, civil)

          positions.set(person.i, p)
          space.place(person.i, p)
        }

        if (group.ball && ball) positions.set(group.ball.i, ball)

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

      if (play && arrived && timeNeeded < (closing - hour) * 15)
        group.returning = true
      if (!play) group.returning = false

      let carrier: CampusPose | undefined

      for (const person of group.people) {
        const { path, actor } = person
        const original = actor.pose(group.playTime, civil)

        if (!path) {
          const resting = {
            ...original,
            detail: undefined,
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

        // A player who has finished the stay starts the return on the outdoor
        // approach. Keep them indoors until their first outdoor step is clear.
        const resuming =
          group.returning && path.entrance && person.along === path.length

        const previous =
          resuming && path.entrance
            ? Math.max(
                0,
                path.threshold -
                  path.entrance.run -
                  3 -
                  ((person.slot - 1) % 4) * 1.1,
              )
            : person.along

        let along = wait
          ? previous
          : Math.max(
              0,
              Math.min(
                path.length,
                previous + (group.returning ? -1 : 1) * dt * walkSpeed,
              ),
            )

        // Players coming around opposite sides of a residence can meet
        // head-on just before they turn onto the same stair. One takes that
        // turn while the next waits far enough back to keep it clear.
        const toe = path.entrance
          ? path.threshold - path.entrance.run - 0.65
          : -Infinity

        const queueAt = Math.max(0, toe - 7)
        const mergeEnd = toe + 1.15

        if (
          path.entrance &&
          !group.returning &&
          along > queueAt &&
          previous < mergeEnd
        ) {
          const first = entering.get(path.entrance)

          if (first && first !== person) along = Math.max(previous, queueAt)
          else entering.set(path.entrance, person)
        }

        const next = path.at(along)
        const before = positions.get(person.i) ?? original
        const last = resuming ? path.at(previous) : before
        const nudge = dt * 0.85

        let passingSide = 1

        if (path.entrance && previous > toe - 1) {
          const v = path.entrance

          const across =
            (next.x - v.door[0]) * v.u[0] + (next.y - v.door[1]) * v.u[1]

          const right = -Math.sin(next.h) * v.u[0] + Math.cos(next.h) * v.u[1]

          passingSide = -Math.sign(across * right) || 1
        }

        const sides = [
          Math.sign(person.side) * Math.max(0, Math.abs(person.side) - nudge),
          person.side,
          person.side + passingSide * nudge,
          person.side - passingSide * nudge,
        ]

        let p = before

        // The shared crowd follows the outdoor approach. The final merge,
        // stair lanes and the first step back onto the court stay choreographed.
        const openWalk =
          !resuming &&
          Math.min(previous, along) > 2 &&
          Math.max(previous, along) <
            (path.entrance ? queueAt : path.length - 2)

        const sampled =
          openWalk &&
          space.passing?.(actor, before, path, previous, along, person.side, dt)

        const steps = [
          { distance: along, sides },
          { distance: previous, sides },
        ]

        if (sampled)
          steps.unshift({
            distance: sampled.distance,
            sides: [sampled.lateral],
          })

        for (const { distance, sides: options } of steps) {
          const at = distance === along ? next : path.at(distance)

          const passingSpace = Math.max(
            0,
            Math.min(
              1,
              distance / 2,
              (path.length - distance) / 2,
              stairPassingSpace(path, distance, toe),
            ),
          )

          let accepted = false

          for (const side of options) {
            if (
              distance === previous &&
              !wait &&
              along !== previous &&
              Math.abs(side) <= Math.abs(person.side)
            )
              continue
            if (Math.abs(side) > 4) continue

            const lateral = side * passingSpace

            const candidate: CampusPose = {
              speed: 0,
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

              if (distance >= path.threshold - run - 0.65) {
                if (Math.abs(x * u[0] + y * u[1]) > 0.8) continue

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

        if (
          path.entrance &&
          entering.get(path.entrance) === person &&
          (person.along >= mergeEnd || group.returning)
        )
          entering.delete(path.entrance)

        const home = person.along >= path.length

        const dx = p.x - last.x,
          dy = p.y - last.y

        const speed = p !== before && dt > 0 ? Math.hypot(dx, dy) / dt : 0

        const pose: CampusPose = {
          ...p,
          detail: undefined,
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

      if (group.ball && ball && carrier)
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
