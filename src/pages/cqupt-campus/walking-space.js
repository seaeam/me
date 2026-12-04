const shoulder = [0.31, 0.31]

// People leaving the courts and passengers at the kerb use the same occupied
// space as ordinary traffic. An onboard passenger is represented by the bus.
export function walkingSpace(travellers, road, byId, meet) {
  const people = new Map()
  const passengers = travellers.filter((t) => t.actor.kind === 'rider')

  function put(t, p) {
    if (p.hidden) {
      people.delete(t)

      return
    }

    people.set(t, { actor: t.actor, pose: p, size: shoulder })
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
        !q.walkingHome ||
        q.speed < 0.05 ||
        Math.abs(p.x - q.x) > 14 ||
        Math.abs(p.y - q.y) > 14
      )
        continue

      for (const lead of [0.45, 0.9, 1.35]) {
        const at = {
          ...q,
          x: q.x + Math.cos(q.h) * q.speed * lead,
          y: q.y + Math.sin(q.h) * q.speed * lead,
        }

        if (meet(t.actor.pose(t.clock + lead), t.size, at, shoulder))
          return body
      }
    }

    return null
  }

  function free(t, p) {
    if (t.actor.clearSidewalk && !t.actor.clearSidewalk(p.x, p.y)) return false

    return (
      !blocks(t, p, shoulder) &&
      !road.some(
        (other) =>
          !other.pose.hidden && meet(p, shoulder, other.pose, other.size),
      )
    )
  }

  function board() {
    for (const t of passengers) {
      const bus = byId.get(t.actor.vehicleId)

      const p = bus?.pose.hidden
        ? { ...bus.pose, carrier: bus.actor.id }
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
    board,
    blocks,
    crossing,
    canWalk(i, p) {
      return free(travellers[i], p)
    },
    place(i, p) {
      const t = travellers[i]

      if (p.walkingHome && !p.hidden) put(t, p)
      else people.delete(t)
    },
    pose(t) {
      return t.actor.kind === 'rider' || t.size ? t.pose : undefined
    },
  }
}
