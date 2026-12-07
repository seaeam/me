import { Path } from '@/pages/post/components/factory-yard/vendor/yard/kernel/path'
import { roadSide } from '../../kernel/road-side'
import { serviceStopName } from '../../data/landmarks'
import { campusExit, type Monument } from './campus-exit'
import type { Ring } from '../../kernel/footprint'
import type {
  Road,
  RoadPose,
  Heading,
  TrafficPoint,
  TrafficPath,
  Timetable,
  TimedStop,
} from './traffic-types'
import { doorAlong, doorTravel, shuttleDwell, stepHeight } from './shuttle-stop'

class PlatformRamp extends Path {
  override at(distance: number): Heading {
    const point = super.at(distance)

    if (!point) throw new RangeError('Missing point on the shuttle ramp')

    return point
  }
}

interface JourneyTarget {
  destination: string
  destinationEnglish?: string
  destinationAlong?: number
}

export interface Footway extends TrafficPath {
  target?: JourneyTarget
}

type WalkActivity =
  'toShuttle' | 'fromShuttle' | 'boardingShuttle' | 'alighting'

export interface WalkPose extends RoadPose {
  route: Footway
  activity: WalkActivity
  distance: number
  lateral?: number
  altitude: number
  passingSide?: number
  carrier?: null
}

export interface RestPose extends RoadPose {
  route: null
  activity: 'offDuty' | 'riding' | 'waiting'
  carrier?: string | null
  partySize?: number
  lateral?: number
}

export type RiderPose = WalkPose | RestPose

export type ScheduledPose = RiderPose & {
  cycle: number
  canStartAtGate: boolean
  secondsToDestination: number
}

export interface BusActor {
  id: string
  kind: string
  path?: Road | null
  worldSeed?: string | null
  lineNumber?: number
  entryClock?: number
  pose(time: number): RoadPose
}

export interface Trip {
  road: Road
  origin?: Platform
  destination?: Platform
  approach?: Footway
  exitWalk?: Footway
  optional?: boolean
  rideTarget: JourneyTarget
  pose(time: number): ScheduledPose
}

interface Platform {
  footway: Footway
  gateWalk: Footway
  route: Footway
  second: boolean
  arrival: number
  number: number
}

export const pace = 1.3

const xy = ({ x, y }: TrafficPoint): [number, number] => [x, y]

function section(path: TrafficPath, from: number, to: number): Footway {
  const direction = Math.sign(to - from)

  return {
    length: Math.abs(to - from),
    at(d: number) {
      const p = path.at(from + direction * d)

      return { ...p, h: direction > 0 ? p.h : p.h + Math.PI }
    },
  }
}

function platform(
  run: Timetable,
  pavement: ReturnType<typeof roadSide>,
  stop: TimedStop,
  front: boolean,
  boundary?: Ring,
  monuments?: readonly Monument[],
  second = false,
): Platform {
  const p = run.road.at(stop.along)
  const ahead = front ? doorAlong.front : doorAlong.rear

  const c = Math.cos(p.h),
    s = Math.sin(p.h)

  const door = [p.x + ahead * c - 1.2 * s, p.y + ahead * s + 1.2 * c]
  const atDoor = pavement.distanceAt(stop.along + ahead)
  const kerb = xy(pavement.at(atDoor))

  // The same pavement can meet one gate at both ends of a bus circuit.
  const gate = atDoor < pavement.length - atDoor ? 0 : pavement.length
  const along = second ? atDoor + Math.sign(gate - atDoor) * 1.35 : atDoor

  const route = new PlatformRamp(
    second
      ? [xy(pavement.at(along)), kerb, door]
      : front
        ? [kerb, door]
        : [door, kerb],
    0.15,
  )

  const gateWalk = section(pavement, along, gate)

  gateWalk.target = campusExit(gateWalk, boundary, monuments)

  const footway = front ? section(pavement, gate, along) : gateWalk

  const stopTarget = {
    destination: serviceStopName('shuttle', stop.number, 'zh', stop.station),
    destinationEnglish: serviceStopName(
      'shuttle',
      stop.number,
      'en',
      stop.station,
    ),
  }

  if (front) footway.target = stopTarget

  return {
    footway,
    gateWalk,
    route: Object.assign(route, { target: stopTarget }),
    second,
    arrival: stop.arrival,
    number: stop.number,
  }
}

export function stride(
  route: Footway,
  distance: number,
  activity: WalkActivity,
): WalkPose {
  return {
    ...route.at(distance),
    ...route.target,
    distance,
    route,
    speed: pace,
    activity,
    altitude: stepHeight(activity, distance, route.length),
  }
}

function passenger(
  run: Timetable,
  origin: Platform | undefined,
  destination: Platform | undefined,
  period: number,
  bus: BusActor,
  shift: number,
  roadExit: JourneyTarget,
): Trip {
  const legs: { start: number; end: number; at(time: number): RiderPose }[] = []

  const off: RestPose = {
    ...run.road.at(0),
    hidden: true,
    speed: 0,
    route: null,
    activity: 'offDuty',
  }

  const rideTarget = destination?.route.target ?? roadExit
  const approach = origin?.footway
  const exitWalk = destination?.footway

  function walk(start: number, route: Footway, activity: WalkActivity) {
    const end = start + route.length / pace

    legs.push({
      start,
      end,
      at(t) {
        const distance = Math.min(route.length, Math.max(0, t - start) * pace)

        return stride(route, distance, activity)
      },
    })

    return end
  }

  let aboard = run.start

  if (origin) {
    const board = origin.arrival + (origin.second ? 4.6 : 3)
    const queue = origin.arrival - (origin.second ? 2 : 3)

    const waiting: RestPose = {
      ...origin.route.at(0),
      ...rideTarget,
      speed: 0,
      route: null,
      activity: 'waiting',
    }

    walk(queue - origin.footway.length / pace, origin.footway, 'toShuttle')
    legs.push({ start: queue, end: board, at: () => waiting })
    aboard = walk(board, origin.route, 'boardingShuttle')
  }

  const leave = destination ? destination.arrival + doorTravel : run.end

  legs.push({
    start: aboard,
    end: leave,
    at(t) {
      return {
        ...bus.pose(t - shift),
        ...rideTarget,
        hidden: true,
        carrier: bus.id,
        route: null,
        activity: 'riding',
      }
    },
  })
  if (destination) {
    const exit = walk(leave, destination.route, 'alighting')

    walk(exit, destination.footway, 'fromShuttle')
  }

  const start = legs[0].start
  const finish = legs[legs.length - 1].end
  const duration = finish - start
  const repeat = Math.ceil((duration + 1) / period) * period

  const latestWalkStart = origin
    ? origin.arrival +
      shuttleDwell -
      doorTravel -
      (origin.footway.length + origin.route.length) / pace
    : -Infinity

  function pose(time: number): ScheduledPose {
    const cycle = Math.floor((time + shift - start) / repeat)
    const t = time + shift - cycle * repeat
    const leg = legs.find((leg) => t < leg.end)

    return {
      ...(leg ? leg.at(t) : off),
      cycle,
      canStartAtGate: t <= latestWalkStart,
      secondsToDestination: Math.max(0, finish - t),
    }
  }

  return {
    pose,
    road: run.road,
    origin,
    destination,
    approach,
    exitWalk,
    rideTarget,
  }
}

// Each traveller walks in or out through a real end of the mapped road.
// Longer walks can span several departures before the next journey starts.
export function shuttlePassengers(
  service: { runs: readonly Timetable[]; period: number },
  bus: BusActor,
  shift: number,
  walkable?: Parameters<typeof roadSide>[4],
  boundary?: Ring,
  monuments?: readonly Monument[],
) {
  const people: Trip[] = []

  for (const run of service.runs) {
    if (!run.stops.length) continue

    const pavement = roadSide(run.road, 3.1, 0, run.road.length, walkable)

    // Riders at successive stops have overlapping trips on the same coach.
    const span = run.stops.length > 2 ? 2 : 1
    const roadExit = campusExit(run.road, boundary, monuments)

    function add(
      on: TimedStop | undefined,
      off: TimedStop | undefined,
      second = false,
    ) {
      const origin =
        on && platform(run, pavement, on, true, boundary, monuments, second)

      const destination =
        off && platform(run, pavement, off, false, boundary, monuments)

      const trip = passenger(
        run,
        origin,
        destination,
        service.period,
        bus,
        shift,
        roadExit,
      )

      people.push(trip)

      return trip
    }

    for (let i = -span; i < run.stops.length; i++)
      add(run.stops[i], run.stops[i + span])

    if (bus.lineNumber) {
      // Riders who boarded and will alight off-map share one through-trip
      // record. Each rider using a visible stop has a separate walking route.
      add(undefined, undefined)
      add(undefined, run.stops.at(-1))
      add(run.stops[0], undefined, true)
      for (let i = 1; i < run.stops.length - 1; i++)
        add(run.stops[i], run.stops[i + 1], true).optional = true
    }
  }

  return people
}
