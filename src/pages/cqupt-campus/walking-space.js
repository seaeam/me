import { movePassenger } from './shuttle-passengers'
import { atOpenDoor } from './shuttle-stop'

const shoulder = [0.31, 0.31]

// People leaving the courts and passengers at the kerb use the same occupied
// space as ordinary traffic. An onboard passenger is represented by the bus.
export function walkingSpace(travellers, road, byId, meet, near = () => road) {
  const people = new Map()
  const passengers = travellers.filter((t) => t.actor.kind === 'rider')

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
    for (const [other, body] of people)
      if (other !== t && meet(p, size, body.pose, shoulder)) return body

    return null
  }

  function crossing(t, p) {
    const contact = blocks(t, p)

    if (contact || t.actor.kind === 'student') return contact

    for (const body of people.values()) {
      const q = body.pose

      if (
        (!q.walkingHome &&
          q.activity !== 'toShuttle' &&
          q.activity !== 'fromShuttle') ||
        Math.abs(p.x - q.x) > 14 ||
        Math.abs(p.y - q.y) > 14
      )
        continue

      const origin = q.route?.at(q.distance)

      for (const lead of [0.45, 0.9, 1.35, 1.8, 2.25, 2.7, 3.15]) {
        const d = q.speed * lead
        const along = q.distance + (q.returning ? -d : d)

        const walk =
          origin && q.route.at(Math.max(0, Math.min(q.route.length, along)))

        const at = walk
          ? { ...walk, x: walk.x + q.x - origin.x, y: walk.y + q.y - origin.y }
          : { x: q.x + Math.cos(q.h) * d, y: q.y + Math.sin(q.h) * d, h: q.h }

        const vehicle = t.actor.pose(t.clock + lead)

        if (!vehicle.hidden && meet(vehicle, t.size, at, shoulder)) return body
      }
    }

    return null
  }

  function free(t, p) {
    if (t.actor.clearSidewalk && !t.actor.clearSidewalk(p.x, p.y)) return false

    return (
      !blocks(t, p, shoulder) &&
      !near(p).some(
        (other) =>
          !other.pose.hidden &&
          meet(p, shoulder, other.pose, other.size) &&
          !(other.actor.id === t.actor.vehicleId && atOpenDoor(other.pose, p)),
      )
    )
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
    return passengers.some(
      ({ actor, pose }) =>
        actor.vehicleId === bus.actor.id &&
        actor.shuttleTrip?.road === bus.pose.road &&
        actor.shuttleTrip.destination?.number === bus.pose.atStopNumber &&
        (pose.carrier === bus.actor.id || pose.activity === 'alighting'),
    )
  }

  function leaving({ pose }) {
    return Number(Boolean(pose.carrier) || pose.activity === 'alighting')
  }

  function board(dt = 0, seek = false, civil) {
    // Clear the rear door before the front queue checks this same stop.
    passengers.sort((a, b) => leaving(b) - leaving(a))
    for (const t of passengers) {
      const bus = byId.get(t.actor.vehicleId)

      if (t.actor.shuttleTrip) {
        if (seek) t.passengerReady = false

        t.pose = movePassenger(t, bus, dt, civil, {
          clear: (p) => free(t, p),
          canBoard: () => !unloading(bus),
          besideStoppedVehicle,
        })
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
        passengers.some(
          (t) =>
            t.actor.vehicleId === bus.actor.id &&
            t.actor.shuttleTrip &&
            t.pose.activity === 'boardingShuttle',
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
