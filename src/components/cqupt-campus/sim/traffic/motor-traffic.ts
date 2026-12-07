import { parkingDwell } from './car-parking'
import { campusExit } from './campus-exit'
import { drivingProfile } from './driving-profile'
import { dailySample } from '../../kernel/daily-variation'
import type {
  Road,
  RoadPose,
  ServiceStop,
  ShuttleStation,
  Timetable,
  TrafficPath,
} from './traffic-types'

interface ServicePose extends RoadPose {
  distance: number
  route: TrafficPath | null
  timetable: Timetable
  secondsToExit: number
  dwellToExit: number
  waiting?: boolean
  inbound?: boolean
  atStop?: number
  atStopNumber?: number | null
  atStation?: ShuttleStation | null
  nextStation?: ShuttleStation
  nextStopNumber?: number | null
  terminal?: boolean
  remainingLayover?: number
}

type MovingCar = RoadPose & { secondsToExit: number }

export function inReverse(activity?: string | null) {
  return activity === 'givingWay' || activity === 'reverseWait'
}

// Two sides of the same mapped road form a circuit. At a turnaround the
// tangent stays continuous, so vehicles do not jump into the opposing lane.
export function roadCircuit(path: TrafficPath) {
  const radius = 1.35
  const turn = Math.PI * radius
  // Leave the junction mouth clear while a vehicle turns through 180°.
  const inset = Math.min(7, path.length * 0.12)
  const straight = path.length - 2 * inset
  const leg = straight + turn
  const length = 2 * leg

  return {
    closed: true,
    length,
    at(distance: number) {
      const along = ((distance % length) + length) % length
      const back = along >= leg
      const s = along % leg
      const run = Math.min(s, straight)
      const p = path.at(inset + (back ? straight - run : run))
      const h = p.h + (back ? Math.PI : 0)
      const bend = Math.max(0, s - straight) / radius

      return {
        x: p.x - radius * Math.sin(h - bend),
        y: p.y + radius * Math.cos(h - bend),
        h: h - bend,
      }
    },
  }
}

export function roadCars(
  { paths, metres }: { paths: readonly Road[]; metres: number },
  add: (
    kind: 'car',
    path: Road,
    pose: (time: number) => MovingCar,
  ) => { entryClock?: number; cruise?: number },
  worldSeed?: string | null,
  exitFor = (road: Road) => campusExit(road),
  parkingFor?: (road: Road, driving: number) => Road | undefined,
) {
  if (!paths.length) return

  const total = Math.max(paths.length, Math.round(metres / 60))

  paths.forEach((path, index) => {
    const count =
      Math.floor(total / paths.length) + (index < total % paths.length ? 1 : 0)

    const speed = 4.5 + (index % 3) * 0.35

    const arrival = exitFor(path)
    const profile = drivingProfile(path, speed)

    const driving = profile.duration,
      layover = Math.max(15, driving * 0.22)

    const period = driving + layover

    // Shift each lane as a group so the initial cars retain their headway.
    const offset =
      worldSeed == null
        ? 0.28 + (index % 5) * 0.08
        : 0.12 + 0.72 * dailySample(0, index, 'first cars', worldSeed)

    const parkedRuns = new Map<Road, ReturnType<typeof throughService>>()

    for (let i = 0; i < count; i++) {
      const phase = ((i + offset) * driving) / count
      const park = i % 4 !== 3 ? parkingFor?.(path, driving) : undefined

      if (park) {
        let trip = parkedRuns.get(park)

        if (!trip) {
          trip = throughService(park, park, speed, parkingDwell)
          parkedRuns.set(park, trip)
        }

        const actor = add('car', park, (t) => {
          const p = trip(t + phase)
          const next = p.nextStation

          return {
            ...p,
            activity: p.hidden
              ? 'offCampus'
              : p.waiting
                ? 'parkedCar'
                : 'driving',
            destination: next?.name ?? arrival.destination,
            destinationEnglish: next?.english ?? arrival.destinationEnglish,
            destinationAlong: p.nextStopAlong ?? arrival.destinationAlong,
            venue: p.atStation?.name,
            venueEnglish: p.atStation?.english,
          }
        })

        actor.entryClock = trip.period - phase
        actor.cruise = speed
        continue
      }

      const actor = add('car', path, (t) => {
        const clock = (t + phase) % period
        const hidden = clock >= driving
        const { distance, speed: velocity } = profile.at(clock)

        return {
          ...path.at(distance),
          ...arrival,
          distance,
          speed: hidden ? 0 : velocity,
          secondsToExit: hidden ? driving : driving - clock,
          hidden,
          activity: hidden ? 'offCampus' : 'driving',
        }
      })

      actor.entryClock = period - phase
      actor.cruise = speed
    }
  })
}

// Keep the full shuttle clear of junction mouths. Prefer a stretch on which
// both bumpers fit along the kerb. Some mapped roads curve throughout.
function stopAlong(road: Road, ratio: number, low: number, high: number) {
  const aim = road.length * ratio

  const begin = road.length * low,
    end = road.length * high

  let nearest

  for (let offset = 0; offset <= Math.max(end - aim, aim - begin); offset++) {
    for (const d of offset ? [aim - offset, aim + offset] : [aim]) {
      if (
        d < begin ||
        d > end ||
        road.junctions?.some((j) => Math.abs(d - j.distance) < 12)
      )
        continue

      nearest ??= d

      const p = road.at(d)

      const straight = [-6, 6].every((span) => {
        const end = road.at(d + span)

        return (
          Math.hypot(
            end.x - p.x - span * Math.cos(p.h),
            end.y - p.y - span * Math.sin(p.h),
          ) < 0.2
        )
      })

      if (straight) return d
    }
  }

  return nearest
}

function serviceStops(road: Road): ServiceStop[] {
  if (road.stations)
    return [
      { along: 0 },
      ...road.stations.map((stop) => ({ ...stop })),
      { along: road.length },
    ]

  const stops: ServiceStop[] = [{ along: 0 }]

  for (const [number, ideal, low, high] of [
    [1, 0.23, 0.08, 0.45],
    [2, 0.67, 0.52, 0.92],
  ]) {
    const along = stopAlong(road, ideal, low, high)

    if (along != null) stops.push({ along, number })
  }

  stops.push({ along: road.length })

  return stops
}

// A service crosses the campus, stopping at the kerb. The opposite trip
// starts after an off-map layover, on the other side of the same roads.
export function throughService(
  outbound: Road,
  inbound: Road,
  speed: number,
  dwell: number,
  startsInbound = false,
) {
  const legs: {
    start: number
    end: number
    pose: (time: number) => ServicePose
  }[] = []

  const runs: Timetable[] = []
  let period = 0

  function append(duration: number, pose: (time: number) => ServicePose) {
    legs.push({ start: period, end: period + duration, pose })
    period += duration
  }

  const directions = startsInbound ? [inbound, outbound] : [outbound, inbound]

  // Successive parking trips can traverse the identical lane twice. Their
  // run clocks differ, but their geometry, stops and speed limits agree.
  const sharedProfiles: ReturnType<typeof drivingProfile>[] | undefined =
    outbound === inbound ? [] : undefined

  for (const [direction, road] of directions.entries()) {
    const stops: ServiceStop[] = dwell
      ? serviceStops(road)
      : [{ along: 0 }, { along: road.length }]

    const stretches: {
      from: number
      end: number
      start: number
      profile: ReturnType<typeof drivingProfile>
    }[] = []

    const run: Timetable = {
      road,
      timeAt(distance) {
        const stretch = stretches.find((s) => distance <= s.end)

        return stretch
          ? stretch.start + stretch.profile.timeAt(distance - stretch.from)
          : run.end - run.start
      },
      start: period,
      end: period,
      dwell: (stops.length - 2) * dwell,
      stops: [],
    }

    runs.push(run)
    for (let i = 1; i < stops.length; i++) {
      const start = stops[i - 1].along,
        end = stops[i].along

      const route = {
        length: end - start,
        closed: false,
        at: (d: number) => road.at(start + d),
      }

      const leg =
        sharedProfiles?.[i - 1] ??
        drivingProfile(
          route,
          speed,
          Boolean(stops[i - 1].number),
          Boolean(stops[i].number),
        )

      if (direction === 0) sharedProfiles?.push(leg)

      const began = period

      stretches.push({
        from: start,
        end,
        start: began - run.start,
        profile: leg,
      })

      const dwellAhead = (stops.length - 1 - i) * dwell

      function at(
        d: number,
        velocity: number,
        t: number,
        waiting = false,
      ): ServicePose {
        const next = stops[i + Number(waiting)]

        return {
          ...route.at(d),
          route,
          distance: d,
          road,
          roadAlong: start + d,
          speed: velocity,
          timetable: run,
          secondsToExit: run.end - began - t - (waiting ? leg.duration : 0),
          dwellToExit: dwellAhead - (waiting ? t : 0),
          waiting,
          inbound: startsInbound !== Boolean(direction),
          atStopNumber: waiting ? stops[i].number : null,
          atStation: waiting ? stops[i].station : null,
          nextStation: next?.station,
          nextStopNumber: next?.number ?? null,
          nextStopAlong: next?.number ? next.along : null,
          terminal: i === stops.length - 1,
        }
      }

      append(leg.duration, (t) => {
        const { distance, speed } = leg.at(t)

        return at(distance, speed, t)
      })

      const stop = stops[i]

      if (stop.number) {
        run.stops.push({ ...stop, number: stop.number, arrival: period })
        append(dwell, (t) => ({ ...at(route.length, 0, t, true), atStop: t }))
        if (i === stops.length - 2) run.lastDoorsClose = period
      }
    }

    run.end = period

    const layover = 17

    append(layover, (t) => {
      const next = runs[1 - direction]

      return {
        ...road.at(road.length),
        hidden: true,
        route: null,
        distance: road.length,
        speed: 0,
        atStop: t,
        remainingLayover: layover - t,
        timetable: next,
        secondsToExit: next.end - next.start,
        dwellToExit: next.dwell,
      }
    })
  }

  function trip(t: number) {
    const local = t % period,
      leg = legs.find((s) => local < s.end) ?? legs[0]

    return leg.pose(local - leg.start)
  }

  return Object.assign(trip, { runs, period })
}
