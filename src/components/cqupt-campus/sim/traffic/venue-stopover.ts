import type { Coordinate } from '../../kernel/geo-types'
import type { ClearWalk, CrossesRoad, Doorway, Footstep } from './visit-types'
import type { CampusPose, Stopover } from './actor-types'
import { startOfMorningWalks } from '../attendance'
import { hourOfDay } from '../teaching-day'
import { placeName } from '../../data/landmarks'
import { acceptsVisits, venueKind, venueOpen } from '../../data/venues'
import { doorwayPath } from './doorway-path'
import { forecourtDetour } from './forecourt-detour'
import { forecourtApproach } from './forecourt-approach'

// Only cross the facade at the same opening the building mesh uses.
export function venueStopover(
  arrival: CampusPose,
  visit: Doorway | null | undefined,
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
  civil: number,
): Stopover | null {
  if (!visit) return null

  const entry = visit
  const start: Coordinate = [arrival.x, arrival.y]

  const approach = forecourtApproach(start, visit, clear, crossesRoad)

  if (!approach) return null

  function outsideClear(a: Coordinate, b: Coordinate) {
    if (crossesRoad(a, b)) return false

    const steps = Math.max(
      1,
      Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25),
    )

    for (let j = 0; j <= steps; j++) {
      const k = j / steps

      if (!clear(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k))
        return false
    }

    return true
  }

  const route = doorwayPath(approach, visit, outsideClear)
  const dorm = venueKind(entry.place) === 'dorm'

  if (
    !dorm &&
    !acceptsVisits(civil, entry.place, 1, route.threshold / 1.3 / 15)
  )
    return null

  const destination = placeName(entry.place, 'zh')
  const destinationEnglish = placeName(entry.place, 'en')
  const inward = { destination, destinationEnglish }

  const outward = {
    destination: arrival.venue ?? destination + '门前',
    destinationEnglish:
      arrival.venueEnglish ??
      (arrival.venue
        ? placeName({ name: arrival.venue }, 'en')
        : destinationEnglish + ' forecourt'),
  }

  let distance = 0
  let exiting = false
  let detour: ReturnType<typeof forecourtDetour> = null
  let retry = 0
  let giveWay = 0
  const merge = route.threshold - entry.run - 0.65

  function position(at: number, leaving: boolean, speed: number): CampusPose {
    const p = route.at(at)

    const forward =
      (p.x - entry.door[0]) * entry.n[0] + (p.y - entry.door[1]) * entry.n[1]

    const onApproach = at >= merge
    const home = at >= route.length

    return {
      ...p,
      ...(home ? null : leaving ? outward : inward),
      h: p.h + (leaving ? Math.PI : 0),
      route,
      distance: at,
      returning: leaving,
      speed,
      hidden: home,
      indoor: onApproach && forward >= 0 ? entry.place.id : null,
      entrance: onApproach ? entry.place.id : null,
      entranceDistance: onApproach ? entry.gate + forward : undefined,
      activity: home ? 'arrived' : leaving ? 'leave' : 'enter',
      venue: entry.place.name,
      venueEnglish: destinationEnglish,
    }
  }

  let previousDetour: ReturnType<typeof forecourtDetour> = null
  let detourRoute: CampusPose['route']

  function bypass(dt: number, canStep: Footstep): CampusPose | null {
    if (!detour) return null

    const { path, along, rejoin } = detour
    const next = Math.min(path.length, along + dt * 1.3)

    if (previousDetour !== detour) {
      previousDetour = detour

      const direction = exiting ? -1 : 1

      detourRoute = {
        length: path.length + (exiting ? rejoin : route.length - rejoin),
        at: (d) =>
          d <= path.length
            ? path.at(d)
            : route.at(rejoin + direction * (d - path.length)),
      }
    }

    const p = {
      ...path.at(next),
      ...(exiting ? outward : inward),
      route: detourRoute,
      distance: next,
      speed: (next - along) / dt,
      activity: exiting ? 'leave' : 'enter',
      venue: entry.place.name,
      venueEnglish: destinationEnglish,
    }

    if (!canStep(p, next !== along)) {
      retry -= dt
      if (retry <= 0) {
        const here = path.at(along)

        // Measure only the part of the original approach this detour covers.
        // A nearby section behind a wall or beyond the door is not a shortcut.
        const progress = Math.max(
          Math.min(distance, rejoin),
          Math.min(Math.max(distance, rejoin), route.nearest(here.x, here.y)),
        )

        // Keep a reachable junction. Only search farther down the approach
        // when another file has filled the original gap.
        const origins = [distance]

        if (Math.abs(progress - distance) > 0.2) origins.push(progress)

        for (const at of origins) {
          const replacement = forecourtDetour(
            here,
            route,
            at,
            exiting,
            clear,
            crossesRoad,
            canStep,
          )

          if (replacement) {
            distance = at
            detour = replacement
            break
          }
        }

        retry = 1
      }

      return null
    }

    detour.along = next
    if (next === path.length) {
      distance = rejoin
      detour = null
      if (exiting && distance === 0)
        return { ...arrival, x: p.x, y: p.y, h: p.h, joinedWalk: true }
    }

    return p
  }

  return {
    arrival,
    get pose() {
      return position(distance, exiting, 0)
    },
    open: (clock) => dorm || venueOpen(clock, entry.place, 1),
    yieldPassage(from, next) {
      if (exiting || (!detour && distance >= merge)) return

      // Two short approaches can converge from opposite sides with too little
      // space to detour. Give the inbound side of the door priority.
      const here = detour ? detour.path.at(detour.along) : route.at(distance)
      const foot = route.at(detour?.rejoin ?? merge)
      const dx = here.x - foot.x
      const dy = here.y - foot.y
      const x = from.x - foot.x
      const y = from.y - foot.y

      if (
        Math.hypot(dx, dy) > 1 ||
        dx * x + dy * y >= 0 ||
        dx * entry.u[0] + dy * entry.u[1] >= 0
      )
        return
      if (Math.hypot(next.x - foot.x, next.y - foot.y) >= Math.hypot(x, y))
        return

      giveWay = 1
    },
    step(dt, leaving, canStep) {
      if (giveWay > 0) {
        giveWay -= dt

        const along = detour?.along ?? distance

        if (giveWay < 0.55 || along === 0) return null

        const back = Math.max(0, along - dt)
        const path = detour ? detour.path : route

        const p = {
          ...path.at(back),
          ...inward,
          route: path,
          distance: back,
          speed: (along - back) / dt,
          activity: 'yielding',
          venue: entry.place.name,
          venueEnglish: destinationEnglish,
        }

        if (!canStep(p)) return null

        if (detour) detour.along = back
        else distance = back

        return p
      }
      if (detour) return bypass(dt, canStep)
      // Once on the steps, finish the crossing before reacting to a new bell.
      // Someone already outside can turn back before reaching the first tread.
      if (
        leaving &&
        (distance === route.length || distance < merge || distance === 0)
      )
        exiting = true
      // After a completed stay, start the next journey on the public walk.
      // Keep the person inside until their original outdoor position is clear.
      if (exiting && distance === route.length)
        return canStep(arrival) ? arrival : null

      const next = Math.min(
        route.length,
        Math.max(0, distance + (exiting ? -1 : 1) * dt * 1.3),
      )

      const pose = position(next, exiting, next === distance ? 0 : 1.3)

      if (!canStep(pose, next !== distance)) {
        // A pedestrian standing on the exact junction does not close the
        // footway. Hand off the current, already occupied spot beside them.
        if (exiting && !pose.entrance && distance <= 1.35) {
          const p = position(distance, true, 0)

          return { ...arrival, x: p.x, y: p.y, h: p.h, joinedWalk: true }
        }

        retry -= dt
        if (retry > 0 || distance === route.length) return null

        retry = 0.75
        detour = forecourtDetour(
          route.at(distance),
          route,
          distance,
          exiting,
          clear,
          crossesRoad,
          canStep,
        )

        return detour ? bypass(dt, canStep) : null
      }

      retry = 0

      distance = next

      return exiting && next === 0 ? arrival : pose
    },
  }
}

// A late walk can end at a nearby residence on the same block. Use the same
// clear approach, entrance lanes and return walk as an ordinary building visit.
export function nearbyNightResidence(
  arrival: CampusPose,
  doors: Doorway[],
  clear: ClearWalk,
  crossesRoad: CrossesRoad,
  civil: number,
) {
  const hour = hourOfDay(civil)

  if (hour >= startOfMorningWalks && hour < 23) return null

  const distance = (door: Doorway) =>
    Math.hypot(arrival.x - door.outside[0], arrival.y - door.outside[1])

  const nearby = doors
    .filter((door) => distance(door) <= 80)
    .sort((a, b) => distance(a) - distance(b))

  for (const door of nearby) {
    const trip = venueStopover(arrival, door, clear, crossesRoad, civil)

    if (trip) return trip
  }

  return null
}
