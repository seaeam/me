import type { Coordinate } from '../../kernel/geo-types'
import type { CrossesRoad, Doorway, Visit } from './visit-types'
import type { Elevation, CampusBuilding } from '../../kernel/model-types'
import type { TrafficPath, RoadPose } from './traffic-types'
import { CampusPath as Path } from './campus-path'
import { occupies } from '../../kernel/clearance'
import { contains } from '../../kernel/model'
import { venueKind } from '../../data/venues'
import { roadSide } from '../../kernel/road-side'
import { surveyFoundation } from '../../kernel/foundation-survey'
import { doorFraction } from '../../kernel/library-courtyard'
import { entranceFlight } from './entrance-walk'
import { chairFront } from '../activities/chair-motion'
import { halfDoor } from '../../world/landmarks/residence-porch'

// Place the reserved desk and the walk relative to the same threshold.
const inset = 2.8
const approachRun = 4

// A short photographed stair can need an extra tread on the steeper side
// of the hill. Keep the toe on the existing straight approach to the door.
function porchRun(
  bay: Pick<Doorway, 'local'>,
  elevation: Elevation,
  base: number,
  steps: number,
) {
  for (let count = steps; 0.6 + count * 0.3 <= approachRun; count++) {
    const run = 0.6 + count * 0.3

    if (base - elevation(...bay.local(0, -run)) <= count * 0.18) return run
  }

  return approachRun
}

export function studentWalk(path: TrafficPath, offset: number, inset = 0) {
  return roadSide(path, offset, inset, path.length - inset)
}

// Reserve enough pavement at the toe for both shoulders and the turn into
// the door. A narrow apron beside a mapped vehicle lane needs a shorter ramp.
function pavementRun(bay: Pick<Doorway, 'local'>, crossesRoad: CrossesRoad) {
  for (let run = approachRun; run >= 1; run -= 0.25) {
    const toe = -run - 1

    if (!crossesRoad(bay.local(-halfDoor, toe), bay.local(halfDoor, toe)))
      return run
  }

  return 0
}

export function planVisit(
  street: TrafficPath,
  places: CampusBuilding[],
  assigned: Set<string>,
  elevation: Elevation,
  crossesRoad: CrossesRoad = () => false,
): Visit | null {
  const tip = street.at(street.length)
  const end: Coordinate = [tip.x, tip.y]
  const candidates = []

  for (const place of places) {
    if (
      !place.id ||
      assigned.has(place.id) ||
      ![
        'class',
        'lunch',
        'reading',
        'dorm',
        'lab',
        'office',
        'auditorium',
      ].includes(venueKind(place) ?? '')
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

      const u: Coordinate = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]

      const pos = courtyardFront
        ? length * doorFraction
        : Math.min(
            length - 3,
            Math.max(3, (end[0] - a[0]) * u[0] + (end[1] - a[1]) * u[1]),
          )

      const door: Coordinate = [a[0] + pos * u[0], a[1] + pos * u[1]]
      const n: Coordinate = [-u[1], u[0]]

      if (!contains([door[0] + n[0], door[1] + n[1]], outer)) {
        n[0] *= -1
        n[1] *= -1
      }

      const local = (side: number, forward: number): Coordinate => [
        door[0] + side * u[0] + forward * n[0],
        door[1] + side * u[1] + forward * n[1],
      ]

      const outside = local(0, -approachRun),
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
    const steps = bay.place.entranceSteps
    const apron = steps ? approachRun : pavementRun(bay, crossesRoad)

    if (!apron) continue

    const approach = bay.local(0, -apron)
    const front = bay.local(chairFront, inset)

    const leg = new Path(
      [
        end,
        approach,
        bay.door,
        bay.local(0, 0.8),
        bay.local(chairFront, 1.5),
        front,
        bay.seat,
      ],
      (p) => (p === front ? 0 : 0.35),
    )

    const gate = leg.nearest(...bay.door)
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
    const run = steps ? porchRun(bay, elevation, base, steps) : apron
    const outside = steps ? bay.local(0, -run) : approach
    const toe = elevation(...outside)
    const minimumBase = steps ? toe + steps * 0.15 : -Infinity

    const path = {
      length: street.length + leg.length,
      at(d: number) {
        return d <= street.length ? street.at(d) : leg.at(d - street.length)
      },
    }

    return {
      ...bay,
      outside,
      minimumBase,
      approach: [end, approach, bay.door],
      path,
      flight: entranceFlight(run, Math.max(base, minimumBase) - toe, steps),
      gate: street.length + gate,
      run,
      chairHeading: Math.atan2(bay.u[1], bay.u[0]),
    }
  }

  return null
}

export function visitPose(
  p: RoadPose & { distance: number; waiting: boolean },
  visit: Visit,
) {
  const indoors = p.distance >= visit.gate
  const along = p.distance - visit.gate + visit.run
  const ramp = Math.max(0, Math.min(1, along / visit.run))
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
        ? 'arrived'
        : 'walking'

  const flight = visit.flight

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
    destination: p.waiting
      ? null
      : p.returning
        ? visit.origin
        : (visit.destination ?? visit.place.name),
    destinationEnglish: p.waiting
      ? undefined
      : p.returning
        ? visit.originEnglish
        : visit.destinationEnglish,
    venueEnglish: indoors
      ? visit.destinationEnglish
      : p.waiting
        ? visit.originEnglish
        : undefined,
    venue: indoors ? visit.place.name : p.waiting ? visit.origin : null,
  }
}
