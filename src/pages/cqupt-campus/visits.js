import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { occupies } from './clearance'
import { contains } from './model'
import { venueKind } from './venues'
import { roadSide } from './road-side'
import { surveyFoundation } from './foundation-survey'
import { doorFraction } from './library-courtyard'
import { entranceFlight } from './entrance-walk'

// Place the reserved desk and the walk relative to the same threshold.
const inset = 2.8
const run = 4

export function studentWalk(path, offset, inset = 0) {
  return roadSide(path, offset, inset, path.length - inset)
}

export function planVisit(street, places, assigned, elevation) {
  const tip = street.at(street.length)
  const end = [tip.x, tip.y]
  const candidates = []

  for (const place of places) {
    if (
      !place.id ||
      assigned.has(place.id) ||
      !['class', 'lunch', 'reading', 'dorm', 'lab', 'office'].includes(
        venueKind(place),
      )
    )
      continue

    const { rings, box, courtyardFront } = place
    const outer = rings[0]

    // The reader crosses the forecourt from the kerb beside the end of the wing.
    const approachLimit = courtyardFront
      ? 12 +
        doorFraction *
          Math.hypot(
            outer[courtyardFront][0] - outer[courtyardFront - 1][0],
            outer[courtyardFront][1] - outer[courtyardFront - 1][1],
          )
      : 35

    if (
      end[0] < box.minX - approachLimit ||
      end[0] > box.maxX + approachLimit ||
      end[1] < box.minY - approachLimit ||
      end[1] > box.maxY + approachLimit
    )
      continue

    const high = Math.max(...outer.map((p) => elevation(...p)))

    for (let edge = 1; edge < outer.length; edge++) {
      if (courtyardFront && edge !== courtyardFront) continue

      const a = outer[edge - 1],
        b = outer[edge]

      const length = Math.hypot(b[0] - a[0], b[1] - a[1])

      if (length < 8) continue

      const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]

      const pos = courtyardFront
        ? length * doorFraction
        : Math.min(
            length - 3,
            Math.max(3, (end[0] - a[0]) * u[0] + (end[1] - a[1]) * u[1]),
          )

      const door = [a[0] + pos * u[0], a[1] + pos * u[1]]
      const n = [-u[1], u[0]]

      if (!contains([door[0] + n[0], door[1] + n[1]], outer)) {
        n[0] *= -1
        n[1] *= -1
      }

      const local = (side, forward) => [
        door[0] + side * u[0] + forward * n[0],
        door[1] + side * u[1] + forward * n[1],
      ]

      const outside = local(0, -run),
        seat = local(0, inset)

      const distance = Math.hypot(end[0] - outside[0], end[1] - outside[1])

      if (
        distance > approachLimit ||
        (end[0] - door[0]) * n[0] + (end[1] - door[1]) * n[1] > -1 ||
        high - elevation(...outside) > 2
      )
        continue
      if (
        ![-1.6, 1.6].every((w) =>
          [0.5, inset + 1].every((d) => {
            const q = local(w, d)

            return (
              contains(q, outer) && !rings.slice(1).some((r) => contains(q, r))
            )
          }),
        )
      )
        continue

      candidates.push({
        place,
        edge,
        pos,
        door,
        u,
        n,
        outside,
        seat,
        local,
        distance,
      })
    }
  }

  candidates.sort((a, b) => a.distance - b.distance)
  for (const bay of candidates) {
    const leg = new Path([end, bay.outside, bay.seat], 0.45)
    const gate = leg.length - inset
    let clear = true

    for (let d = 0; d < leg.length; d += 0.5) {
      const { x, y } = leg.at(d)

      if (
        places.some((b) =>
          b === bay.place
            ? d < gate - 0.6 && occupies([x, y], b, 0.32)
            : occupies([x, y], b, 0.45),
        )
      ) {
        clear = false
        break
      }
    }

    if (!clear) continue

    const { base } = surveyFoundation(bay.place, elevation)

    const path = {
      length: street.length + leg.length,
      at(d) {
        return d <= street.length ? street.at(d) : leg.at(d - street.length)
      },
    }

    return {
      ...bay,
      approach: [end, bay.outside, bay.door],
      path,
      flight: entranceFlight(run, base - elevation(...bay.outside)),
      gate: street.length + gate,
      run,
      chairHeading: Math.atan2(bay.u[1], bay.u[0]),
    }
  }

  return null
}

export function visitPose(p, visit) {
  const indoors = p.distance >= visit.gate
  const ramp = Math.max(0, Math.min(1, (p.distance - visit.gate + run) / run))
  const seated = indoors && p.waiting

  let activity = seated
    ? visit.place.groundFloorUse === 'shop'
      ? 'lobbyWait'
      : venueKind(visit.place)
    : indoors
      ? p.returning
        ? 'leave'
        : 'enter'
      : p.waiting
        ? 'resting'
        : 'walking'

  const flight = visit.flight
  const along = p.distance - visit.gate + visit.run

  if (flight && along > 0 && along < flight.count * flight.going) {
    const climbing = p.returning ? flight.riser < 0 : flight.riser > 0

    activity = climbing ? 'upSteps' : 'downSteps'
  }

  return {
    ...p,
    indoor: indoors ? visit.place.id : null,
    seated,
    ramp,
    activity,
    h: seated ? visit.chairHeading : p.h,
    destination: !p.returning && !p.waiting ? visit.place.name : null,
    venue: indoors ? visit.place.name : null,
  }
}
