import type { Coordinate } from '../../kernel/geo-types'
import type { ClearWalk, CrossesRoad, Doorway, Visit } from './visit-types'
import type {
  Elevation,
  CampusBuilding,
  CampusField,
} from '../../kernel/model-types'
import type { TrafficPath, TrafficPoint } from './traffic-types'

type StopPlace = CampusBuilding | CampusField
interface Frontage {
  point: Coordinate
  gap: number
  tangent: Coordinate
  left: number
  right: number
}
interface Stop {
  along: number
  place: StopPlace
  gap?: number
  approach?: TrafficPath
  paths?: [Coordinate, Coordinate]
  used?: number
  tangent?: Coordinate
  left?: number
  right?: number
  point?: Coordinate
}
interface PlannedWalk {
  visit?: Visit
  walk: TrafficPath & { approaches?: Coordinate[][] }
  origin?: string
  destination?: string
  phase?: number
  approach?: number
  originPlace?: StopPlace
  destinationPlace?: StopPlace
  alternative?: { walk: TrafficPath; destination?: string; place: StopPlace }
}
type Outline = { sidewalk: TrafficPath; weight?: number } & (
  | {
      visit: Visit
      origins: Stop[]
      from: number
      to: number
      street: TrafficPath
    }
  | {
      visit?: undefined
      from: Stop
      to: Stop
      alternative?: Stop
      origin?: string
      destination?: string
      phase: number
    }
)

import { contains, nearbyFootprints } from '../../kernel/footprint'
import { venueKind } from '../../data/venues'
import { placeName } from '../../data/landmarks'
import { illustratedEntrance } from '../../world/landmarks/illustrated-entrance'
import { clearResidencePorch } from '../../world/landmarks/residence-porch'
import { planVisit, studentWalk } from './visits'
import { CampusPath as Path } from './campus-path'

const xy = (p: TrafficPoint): Coordinate => [p.x, p.y]

function frontage(p: TrafficPoint, ring: Coordinate[]): Frontage | null {
  let nearest: Frontage | null = null

  for (let i = 1; i < ring.length; i++) {
    const [x, y] = ring[i - 1]
    const dx = ring[i][0] - x
    const dy = ring[i][1] - y
    const length = Math.hypot(dx, dy)

    if (length < 2) continue

    const f = Math.max(
      0.12,
      Math.min(0.88, ((p.x - x) * dx + (p.y - y) * dy) / length ** 2),
    )

    const ex = x + dx * f
    const ey = y + dy * f
    const gap = Math.hypot(p.x - ex, p.y - ey)

    if (gap < 1 || gap > 45 || gap >= (nearest?.gap ?? Infinity)) continue

    // Meet in the forecourt, a metre clear of the facade.
    nearest = {
      gap,
      tangent: [dx / length, dy / length],
      left: -f * length + 1,
      right: (1 - f) * length - 1,
      point: [ex + (p.x - ex) / gap, ey + (p.y - ey) / gap],
    }
  }

  return nearest
}

function walkingStops(
  sidewalk: TrafficPath,
  placesAt: (x: number, y: number) => readonly StopPlace[],
  clear: ClearWalk,
  side: number,
  crossesRoad: CrossesRoad,
): Stop[] {
  const stops = new Map<CampusBuilding | CampusField, Frontage & Stop>()
  const count = Math.ceil(sidewalk.length / 10)

  for (let i = 0; i <= count; i++) {
    const along = (sidewalk.length * i) / count
    const p = sidewalk.at(along)

    for (const place of placesAt(p.x, p.y)) {
      const box = place.box

      if (
        p.x < box.minX - 45 ||
        p.x > box.maxX + 45 ||
        p.y < box.minY - 45 ||
        p.y > box.maxY + 45
      )
        continue

      const front = frontage(p, place.rings[0])

      if (!front || front.gap >= (stops.get(place)?.gap ?? Infinity)) continue

      // A roadside forecourt is approached from its own pavement.
      // Cross-campus visits already use the mapped crossings and approaches.
      const lateral =
        (front.point[1] - p.y) * Math.cos(p.h) -
        (front.point[0] - p.x) * Math.sin(p.h)

      if (side * lateral < -0.5) continue

      if (crossesRoad(xy(p), front.point)) continue

      const approach = new Path([xy(p), front.point])
      let reachable = approach.length > 0.1

      for (let s = 0; reachable && s < approach.length + 1; s++) {
        const q = approach.at(Math.min(s, approach.length))

        reachable = clear(q.x, q.y)
      }

      if (reachable)
        stops.set(place, {
          place,
          along,
          approach,
          ...front,
          paths: [xy(p), front.point],
          used: 0,
        })
    }
  }

  return [...stops.values()].sort((a, b) => a.along - b.along)
}

function walkSection(path: TrafficPath, from: number, to: number) {
  const direction = to >= from ? 1 : -1

  return {
    length: Math.abs(to - from),
    at(d: number) {
      const p = path.at(from + direction * d)

      return direction === 1 ? p : { ...p, h: p.h + Math.PI }
    },
  }
}

function spreadStop(
  sidewalk: TrafficPath,
  stop: Stop,
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
): Stop {
  if (
    !stop.approach ||
    !stop.point ||
    !stop.tangent ||
    stop.left == null ||
    stop.right == null ||
    stop.used == null
  )
    return stop

  const seed = ++stop.used

  const left = Math.max(-10, stop.left),
    right = Math.min(10, stop.right)

  const shift = left + (right - left) * ((seed * 0.61803398875) % 1)
  const [tx, ty] = stop.tangent

  const point: Coordinate = [
    stop.point[0] + tx * shift,
    stop.point[1] + ty * shift,
  ]

  const kerb = sidewalk.at(stop.along)

  const along = Math.max(
    0,
    Math.min(
      sidewalk.length,
      stop.along + shift * (tx * Math.cos(kerb.h) + ty * Math.sin(kerb.h)),
    ),
  )

  const paths: [Coordinate, Coordinate] = [xy(sidewalk.at(along)), point]

  if (crossesRoad(...paths)) return stop

  const approach = new Path(paths)

  if (!approach.length) return stop

  for (let s = 0; s < approach.length + 1; s++) {
    const p = approach.at(Math.min(s, approach.length))

    if (!clear(p.x, p.y)) return stop
  }

  return { ...stop, along, approach, paths }
}

function betweenStops(
  sidewalk: TrafficPath,
  origin: Pick<Stop, 'along' | 'paths'>,
  destination: Pick<Stop, 'along' | 'paths'>,
) {
  const direction = Math.sign(destination.along - origin.along)
  const reach = Math.min(2, Math.abs(destination.along - origin.along) / 3)
  const start = origin.along + (origin.paths ? direction * reach : 0)
  const end = destination.along - (destination.paths ? direction * reach : 0)
  const street = walkSection(sidewalk, start, end)

  const outbound =
    origin.paths &&
    new Path([origin.paths[1], origin.paths[0], xy(sidewalk.at(start))], 0.8)

  const inbound =
    destination.paths &&
    new Path([xy(sidewalk.at(end)), ...destination.paths], 0.8)

  const first = outbound?.length ?? 0
  const last = first + street.length

  return {
    approaches: [origin.paths, destination.paths].filter(
      (path) => path != null,
    ),
    length: last + (inbound?.length ?? 0),
    at(d: number) {
      if (outbound && d < first) return outbound.at(d)
      if (d <= last || !inbound) return street.at(d - first)

      return inbound.at(d - last)
    },
  }
}

function visitTrip(
  sidewalk: TrafficPath,
  stops: Stop[],
  from: number,
  to: number,
  street: TrafficPath,
  visit: Visit,
  meetingPoint: (stop: Stop) => Stop,
): PlannedWalk {
  const alternatives = stops.filter(
    (s) => s.place !== visit.place && s.approach,
  )

  visit.destination = placeName(visit.place, 'zh')
  visit.destinationEnglish = placeName(visit.place, 'en')

  const nearest = alternatives.sort(
    (a, b) => Math.abs(a.along - from) - Math.abs(b.along - from),
  )[0]

  if (!nearest) {
    const start = Math.max(0, visit.gate - visit.run - 6)
    const path = walkSection(visit.path, start, visit.path.length)

    visit.gate -= start
    visit.path = path
    visit.origin = visit.destination + '门前'
    visit.originEnglish = visit.destinationEnglish + ' forecourt'

    return {
      visit,
      walk: path,
      approach: visit.gate - visit.run,
      originPlace: visit.place,
    }
  }

  const origin = meetingPoint(nearest)
  const approach = betweenStops(sidewalk, origin, { along: to })
  const door = walkSection(visit.path, street.length, visit.path.length)

  visit.gate += approach.length - street.length
  visit.path = {
    approaches: approach.approaches,
    length: approach.length + door.length,
    at: (d) =>
      d <= approach.length ? approach.at(d) : door.at(d - approach.length),
  }
  visit.origin = origin.place.name
  visit.originEnglish = placeName(origin.place, 'en')

  return {
    visit,
    walk: visit.path,
    approach: approach.length,
    originPlace: origin.place,
  }
}

export function campusWalks(
  walkways: { path: TrafficPath; use?: string }[],
  buildings: CampusBuilding[],
  fields: CampusField[],
  elevation: Elevation,
  clear: ClearWalk,
  sample: number | undefined,
  crossesRoad: CrossesRoad,
  seed?: string,
) {
  const placesAt = nearbyFootprints(
    [...buildings, ...fields].filter((place) => place.name),
    45,
  )

  const assigned = new Set<string>()
  const trips: Outline[] = []

  walkways.forEach(({ path, use }, i) => {
    const count = Math.max(2, Math.ceil(path.length / 47))

    const roadside = ['service', 'residential', 'unclassified'].includes(
      use ?? '',
    )

    const width = roadside ? 3.35 : 2.65
    const inset = roadside ? Math.min(5, path.length * 0.1) : 0

    const sides = [width, -width].map((offset) => {
      const sidewalk = studentWalk(path, offset, inset)

      const stops = walkingStops(
        sidewalk,
        placesAt,
        clear,
        roadside ? Math.sign(offset) : 0,
        crossesRoad,
      )

      return { sidewalk, stops }
    })

    if (sample) {
      for (const { sidewalk, stops } of sides) {
        for (let j = 1; j < stops.length; j++) {
          const from = stops[j - 1],
            to = stops[j]

          const length = to.along - from.along + (from.gap ?? 0) + (to.gap ?? 0)

          if (length < 8) continue

          trips.push({
            sidewalk,
            from,
            to,
            weight: length,
            alternative: seed
              ? [stops[j + 1], stops[j - 2]].find(
                  (s) =>
                    s &&
                    s.place.name !== to.place.name &&
                    s.place.name !== from.place.name &&
                    Math.abs(s.along - from.along) > 6,
                )
              : undefined,
            origin: from.place.name,
            destination: to.place.name,
            phase: ((i + j) * 0.61803398875) % 1,
          })
        }
      }
    }

    for (let n = 0; n < count; n++) {
      const { sidewalk, stops } = sides[n % 2]
      // Probe the kerb at several points along long roads for a building door.
      const leg = Math.min(sidewalk.length, 36 + ((i + n) % 19))
      const from = ((sidewalk.length - leg) * (n + 0.5)) / count
      const section = walkSection(sidewalk, from, from + leg)
      let street: TrafficPath = sidewalk

      let visit =
        n === 0 &&
        planVisit(street, buildings, assigned, elevation, crossesRoad)

      if (!visit) {
        street = section
        visit = planVisit(street, buildings, assigned, elevation, crossesRoad)
      }
      if (visit) {
        const to = street === sidewalk ? sidewalk.length : from + leg

        assigned.add(visit.place.id)

        const origins = stops.some((s) => s.approach && s.place !== visit.place)
          ? stops
          : walkingStops(sidewalk, placesAt, clear, 0, crossesRoad)

        trips.push({ sidewalk, origins, from, to, street, visit })
        continue
      }
      if (sample || stops.length < 2) continue

      const index = Math.floor(((n + 0.5) / count) * (stops.length - 1))
      const origin = stops[index]
      const destination = stops[index + 1]

      trips.push({
        sidewalk,
        from: origin,
        to: destination,
        origin: origin.place.name,
        destination: destination.place.name,
        phase: (i * 0.37 + (n + 0.5) * 0.61803398875) % 1,
      })
    }
  })

  // Preserve the one reserved desk per visit. Share the remaining students
  // among the outdoor routes in proportion to their mapped street coverage.
  const weight = trips.reduce((sum, trip) => sum + (trip.weight ?? 0), 0)
  const share = sample && weight ? (sample - assigned.size) / weight : 1
  let covered = 0

  const entrances = new Map<string, Doorway | undefined>()

  for (const { visit } of trips) if (visit) entrances.set(visit.place.id, visit)

  // Players can return to a residence even if no street walk ends there.
  for (const place of buildings) {
    if (place.id && venueKind(place) === 'dorm' && !entrances.has(place.id))
      entrances.set(place.id, illustratedEntrance(place, elevation))
  }

  function meetingPoint(stop: Stop): Stop {
    if (!stop.paths) return stop
    if (
      stop.place.kind === 'sport' &&
      stop.place.use !== 'swimming' &&
      stop.tangent
    ) {
      const [kerb, edge] = stop.paths
      const [tx, ty] = stop.tangent

      // Walk onto the field at the sideline. Pools keep their dry-side approach.
      for (const side of [-1, 1]) {
        const point: Coordinate = [
          edge[0] - 2 * side * ty,
          edge[1] + 2 * side * tx,
        ]

        if (!contains(point, stop.place.rings[0]) || crossesRoad(kerb, point))
          continue

        const approach = new Path([kerb, point])
        let free = true

        for (let d = 0; free && d < approach.length + 0.5; d += 0.5) {
          const p = approach.at(Math.min(d, approach.length))

          free = clear(p.x, p.y)
        }

        if (free) return { ...stop, point, paths: [kerb, point], approach }
      }
    }
    if (stop.place.kind !== 'building') return stop

    const { place } = stop

    if (!entrances.has(place.id))
      entrances.set(place.id, illustratedEntrance(place, elevation))

    const door = entrances.get(place.id)

    if (!door) return stop

    const [kerb, near] = stop.paths

    const dx = near[0] - door.door[0],
      dy = near[1] - door.door[1]

    const side = dx * door.u[0] + dy * door.u[1]
    const forward = dx * door.n[0] + dy * door.n[1]
    const photo = Boolean(place.entrancePhoto)
    const width = photo ? 4.4 : 2.2

    if (Math.abs(side) > width || forward < -door.run - 1.5 || forward > 0)
      return stop

    // Gather beside the porch, leaving the door, the stair and its turning
    // space free in both directions. Keep the original spread of arrivals.
    const reach = width + Math.abs(side) * 0.72

    for (const sign of [Math.sign(side) || 1, -(Math.sign(side) || 1)]) {
      const point = door.local(sign * reach, photo ? -door.run - 2 : forward)
      const paths: [Coordinate, Coordinate] = [kerb, point]

      if (crossesRoad(...paths)) continue

      const approach = new Path(paths)
      let free = approach.length > 0.1

      for (let d = 0; free && d < approach.length + 0.5; d += 0.5) {
        const p = approach.at(Math.min(d, approach.length))

        free =
          clear(p.x, p.y) && (!photo || clearResidencePorch(door, p.x, p.y))
      }

      if (free) return { ...stop, point, paths, approach }
    }

    return stop
  }

  const walks = trips.flatMap<PlannedWalk>((trip) => {
    if (trip.visit)
      return [
        visitTrip(
          trip.sidewalk,
          trip.origins,
          trip.from,
          trip.to,
          trip.street,
          trip.visit,
          meetingPoint,
        ),
      ]

    const start = covered

    covered += trip.weight ?? 1

    const count = Math.round(covered * share) - Math.round(start * share)

    return Array.from({ length: count }, (_, i) => {
      const from = meetingPoint(
        spreadStop(trip.sidewalk, trip.from, clear, crossesRoad),
      )

      const to = meetingPoint(
        spreadStop(trip.sidewalk, trip.to, clear, crossesRoad),
      )

      const other = trip.alternative

      return {
        origin: trip.origin,
        destination: trip.destination,
        originPlace: trip.from.place,
        destinationPlace: trip.to.place,
        walk: betweenStops(trip.sidewalk, from, to),
        alternative: other && {
          walk: betweenStops(trip.sidewalk, from, meetingPoint(other)),
          place: other.place,
          destination: other.place.name,
        },
        phase: (trip.phase + i / count) % 1,
      }
    })
  })

  for (const door of entrances.values()) {
    if (!door) continue

    const { box } = door.place

    door.adjoining = buildings.filter(
      (other) =>
        other !== door.place &&
        other.box &&
        other.box.minX < box.maxX + 3 &&
        other.box.maxX > box.minX - 3 &&
        other.box.minY < box.maxY + 3 &&
        other.box.maxY > box.minY - 3,
    )
  }

  return { walks, entrances }
}

export function trafficApproaches(
  actors: readonly {
    path?: { approaches?: Coordinate[][] } | null
    visit?: Visit
    returnApproaches?: Coordinate[][]
  }[],
) {
  const paths = new Set<Coordinate[]>()

  for (const { visit, path, returnApproaches } of actors) {
    if (visit?.approach) paths.add(visit.approach)

    for (const points of path?.approaches ?? []) paths.add(points)

    for (const points of returnApproaches ?? []) paths.add(points)
  }

  return Array.from(paths, (approach) => ({ approach }))
}
