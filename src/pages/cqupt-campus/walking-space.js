import { pedestrianPriority } from './crossing-priority'
import { movePassenger } from './shuttle-passengers'
import { atOpenDoor } from './shuttle-stop'

const shoulder = [0.31, 0.31]

// People leaving the courts and passengers at the kerb use the same occupied
// space as ordinary traffic. An onboard passenger is represented by the bus.
export function walkingSpace(travellers, road, byId, meet, near = () => road) {
  const people = new Map()
  const passengers = travellers.filter((t) => t.actor.kind === 'rider')
  const byVehicle = new Map()

  for (const t of passengers) {
    const id = t.actor.vehicleId

    if (!byVehicle.has(id)) byVehicle.set(id, [])

    byVehicle.get(id).push(t)
  }

  function put(t, p) {
    const body = people.get(t)

    if (body) body.pose = p
    if (p.hidden) {
      people.delete(t)

      return
    }

    if (!body) people.set(t, { actor: t.actor, pose: p, size: shoulder })
  }

  function blocks(t, p, size = t.size) {
    for (const body of people.values())
      if (
        body.actor !== t.actor &&
        !body.pose.hidden &&
        meet(p, size, body.pose, body.size)
      )
        return body

    return null
  }

  const crossingWalk = (p) =>
    p.walkingHome ||
    p.entrance ||
    p.activity === 'toShuttle' ||
    p.activity === 'fromShuttle'

  function priority(vehicle, body, p) {
    if (!crossingWalk(p) || vehicle.actor.kind === 'student') return null

    const speed = p.speed || 0
    const origin = p.route?.at(p.distance)

    return pedestrianPriority(
      vehicle,
      body,
      speed,
      (lead) => {
        const d = speed * lead
        const along = p.distance + (p.returning ? -d : d)

        const at =
          origin && p.route.at(Math.max(0, Math.min(p.route.length, along)))

        return at
          ? { ...at, x: at.x + p.x - origin.x, y: at.y + p.y - origin.y }
          : { x: p.x + Math.cos(p.h) * d, y: p.y + Math.sin(p.h) * d, h: p.h }
      },
      meet,
    )
  }

  function crossing(t, p) {
    const contact = blocks(t, p)

    if (contact || t.actor.kind === 'student') return contact

    for (const body of people.values()) {
      if (
        Math.abs(p.x - body.pose.x) < 32 &&
        Math.abs(p.y - body.pose.y) < 32 &&
        priority(t, body, body.pose) === true
      )
        return body
    }

    return null
  }

  function free(t, p) {
    if (
      !p.entrance &&
      t.actor.clearSidewalk &&
      !t.actor.clearSidewalk(p.x, p.y)
    )
      return false

    const body = people.get(t)

    return (
      !blocks(t, p, shoulder) &&
      !near(p).some(
        (other) =>
          !other.pose.hidden &&
          !(
            other.actor.id === t.actor.vehicleId && atOpenDoor(other.pose, p)
          ) &&
          (meet(p, shoulder, other.pose, other.size) ||
            (body && priority(other, body, p) === false)),
      )
    )
  }

  function approaching(t, p) {
    function walkingTowards(other) {
      const q = other.pose

      return (
        other.actor !== t.actor &&
        !q.hidden &&
        !q.indoor &&
        q.speed > 0 &&
        Math.cos(p.h - q.h) < 0.25 &&
        meet(p, shoulder, q, other.size)
      )
    }

    if (near(p).some((o) => o.actor.kind === 'student' && walkingTowards(o)))
      return true

    for (const other of people.values()) if (walkingTowards(other)) return true

    return false
  }

  function besideStoppedVehicle(p) {
    return near(p).some(
      (other) =>
        other.actor.kind !== 'student' &&
        !other.pose.hidden &&
        other.pose.speed === 0 &&
        meet(p, [0.85, 0.85], other.pose, other.size),
    )
  }

  function unloading(bus) {
    return byVehicle
      .get(bus.actor.id)
      ?.some(
        ({ actor, pose }) =>
          actor.shuttleTrip?.road === bus.pose.road &&
          actor.shuttleTrip.destination?.number === bus.pose.atStopNumber &&
          (pose.carrier === bus.actor.id || pose.activity === 'alighting'),
      )
  }

  function leaving({ pose }) {
    return Number(Boolean(pose.carrier) || pose.activity === 'alighting')
  }

  function restoreFootstep(t, p) {
    if (free(t, p)) return p

    const waiting = p.activity === 'waiting'
    const route = waiting ? t.actor.shuttleTrip.approach : p.route

    if (
      route &&
      (waiting || ['fromShuttle', 'toShuttle'].includes(p.activity))
    ) {
      const along = waiting ? route.length : p.distance

      // Several timetable entries can describe the same metre of pavement.
      // Space the initial snapshot along the walk; normal playback then takes
      // every step from that same distance.
      for (let gap = 0.9; gap <= 7.3; gap += 0.9) {
        for (const distance of [along - gap, along + gap]) {
          if (distance < 0 || distance >= route.length) continue

          const candidate = {
            ...p,
            ...route.at(distance),
            activity: waiting ? 'toShuttle' : p.activity,
            distance,
            route,
          }

          if (free(t, candidate)) return candidate
        }
      }
    }

    t.passengerReady = false

    return { ...p, hidden: true, speed: 0, activity: 'offDuty' }
  }

  function board(dt = 0, seek = false, civil) {
    if (seek) {
      for (const t of passengers) {
        people.delete(t)
        t.spot = null
      }
    }

    // Clear the rear door before the front queue checks this same stop.
    passengers.sort((a, b) => leaving(b) - leaving(a))
    for (const t of passengers) {
      const bus = byId.get(t.actor.vehicleId)

      if (t.actor.shuttleTrip) {
        if (seek) t.passengerReady = false

        const restoring = !t.passengerReady
        const cycle = t.tripCycle

        const next = movePassenger(t, bus, dt, civil, {
          clear: (p) => free(t, p),
          canBoard: () => !unloading(bus),
          approaching: (p) => approaching(t, p),
          besideStoppedVehicle,
        })

        if (restoring && !next.hidden) t.pose = restoreFootstep(t, next)
        else if (t.pose.hidden && !next.hidden && !free(t, next))
          t.tripCycle = cycle
        else t.pose = next

        put(t, t.pose)
        continue
      }

      const p = bus?.offDuty
        ? { ...bus.pose, carrier: null, route: null }
        : t.actor.pose(bus?.clock ?? 0)

      if (p.hidden) {
        t.spot = null
        t.pose = p
        put(t, p)
        continue
      }
      if (t.spot && t.spot.x === p.x && t.spot.y === p.y) continue

      const dc = Math.cos(p.h),
        ds = Math.sin(p.h)

      const offsets = [
        0, 0.85, -0.85, 1.7, -1.7, 2.55, -2.55, 3.4, -3.4, 4.25, -4.25,
      ]

      t.pose = {
        ...p,
        hidden: true,
        activity: 'riding',
        carrier: t.actor.vehicleId,
      }
      for (const dx of offsets) {
        const candidate = { ...p, x: p.x + dx * dc, y: p.y + dx * ds }

        if (!free(t, candidate)) continue

        t.pose = candidate
        t.spot = { x: p.x, y: p.y }
        break
      }

      put(t, t.pose)
    }
  }

  return {
    people: () => people.values(),
    board,
    holds(bus) {
      return (
        unloading(bus) ||
        byVehicle
          .get(bus.actor.id)
          ?.some(
            (t) => t.actor.shuttleTrip && t.pose.activity === 'boardingShuttle',
          )
      )
    },
    blocks,
    crossing,
    canWalk(i, p) {
      return free(travellers[i], p)
    },
    place(i, p) {
      const t = travellers[i]

      if (p.walkingHome && !p.hidden) put(t, p)
      else if (people.has(t)) put(t, { ...p, hidden: true })
    },
    pose(t) {
      return t.actor.kind === 'rider' || t.size ? t.pose : undefined
    },
  }
}
