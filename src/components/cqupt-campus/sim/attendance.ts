import { dailySample } from '../kernel/daily-variation'
import { acceptsVisits, venueKind } from '../data/venues'
import type { Road, Timetable } from './traffic/traffic-types'
import { stopDelay } from './traffic/driving-profile'
import {
  bellAt,
  hourOfDay,
  campusDayType,
  simulationStartHour,
} from './teaching-day'

interface ScheduledActor {
  kind: string
  id?: string
  worldSeed?: string | null
  service?: { rank: number }
  visit?: { place: Parameters<typeof venueKind>[0] }
  lineNumber?: number
  entryClock?: number
  cruise?: number
  path?: Road | null
}

interface DeparturePose {
  secondsToSeat?: number
  secondsToDestination?: number
  road?: Road
  distance?: number
  roadAlong?: number
  hidden?: boolean
  dwellToExit?: number
  secondsToExit?: number
  timetable?: Timetable
}

// All four published campus shuttle lines share these operating hours.
export const shuttleOpens = 7.5

const shuttleCloses = 22

export const startOfMorningWalks = 5.75

// These cohorts belong to the fictional six-minute teaching day. A clock
// change can seek the timetable; ordinary motion finishes at a trip endpoint.
const walkingDays = new WeakMap<
  ScheduledActor,
  { date: number; rank: number }
>()

function walkingRank(actor: ScheduledActor, civil: number, rank: number) {
  // Keep regular late-night walkers on their existing permissive shift.
  if (!actor.id || rank < 0.008) return rank

  const date = Math.floor(civil / 24)
  let shift = walkingDays.get(actor)

  if (shift?.date !== date) {
    // Preserve the regular commuters. For other walkers the day, not
    // their position in the roster, determines who goes out between bells.
    const draw = dailySample(date, actor.id, 'walk demand', actor.worldSeed)
    const regular = rank < 0.09 || !actor.worldSeed

    shift = {
      date,
      rank: regular
        ? rank + Math.min(rank, 1 - rank) * (0.16 * draw - 0.08)
        : 0.09 + 0.91 * draw,
    }
    walkingDays.set(actor, shift)
  }

  return shift.rank
}

function walkingPool(civil: number) {
  const hour = hourOfDay(civil)

  if (hour >= 2 && hour < startOfMorningWalks)
    return { civil, evening: null, share: 0.008 }

  // After-midnight homeward journeys belong to the preceding evening.
  const evening = hour < 2 ? civil - 24 : civil
  const type = campusDayType(evening)
  const peak = type === 'workday' ? 0.82 : type === 'weekend' ? 0.74 : 0.66

  if (hour >= 18.5 || hour < 2) {
    const since = Math.max(0, (hour < 2 ? 24 + hour : hour) - 23)
    const share = 0.008 + (peak - 0.008) * (1 - since / 3) ** 1.35

    return { civil, evening, share }
  }

  const morning = Math.min(1, (hour - startOfMorningWalks) / 1.25)

  const scheduled =
    morning * bellAt(civil).demand * (type === 'holiday' ? 0.64 : 1)

  const afterClass = peak * Math.max(0, (hour - 17) / 1.5)

  return { civil, evening, share: Math.max(scheduled, afterClass) }
}

let pool: ReturnType<typeof walkingPool> | undefined

function walkingDemand(actor: ScheduledActor, civil: number, baseRank: number) {
  if (pool?.civil !== civil) pool = walkingPool(civil)

  const rank =
    pool.evening == null ? baseRank : walkingRank(actor, pool.evening, baseRank)

  return rank < pool.share
}

export function admits(
  actor: ScheduledActor,
  civil: number,
  secondsToSeat = 0,
) {
  if (actor.visit) {
    if (
      campusDayType(civil) !== 'workday' &&
      venueKind(actor.visit.place) === 'class' &&
      actor.service != null &&
      actor.service.rank >= 0.5
    )
      return false

    return acceptsVisits(civil, actor.visit.place, 1, secondsToSeat / 15)
  }
  if (!actor.service) return true

  if (actor.kind === 'student')
    return walkingDemand(actor, civil, actor.service.rank)

  const { rank } = actor.service
  const hour = hourOfDay(civil)

  if (actor.kind === 'shuttle')
    return hour >= shuttleOpens && hour < shuttleCloses

  if (hour < startOfMorningWalks || hour >= 23)
    return rank < 0.003 && actor.kind === 'car'

  const evening =
    hour >= 19.5
      ? Math.max(0.02, (23 - hour) / 3.5)
      : hour < 7
        ? (hour - startOfMorningWalks) / 1.25
        : 1

  if (actor.kind === 'car') {
    const day = Math.floor(civil / 24)
    const work = campusDayType(civil) === 'workday'

    const peak = Math.max(
      0,
      1 - Math.min(Math.abs(hour - 8.25), Math.abs(hour - 17.25)) / 1.75,
    )

    // Keep regular commuters and rotate the remaining trips. A car already
    // inside the gates always finishes its journey before changing shifts.
    // Short shuttles between adjacent gates return much sooner. Meter them
    // separately so that a quiet cul-de-sac does not fill with through cars.
    const local = (actor.path?.length ?? Infinity) < 300
    const demand = work ? (local ? 0.3 : 0.47) + 0.2 * peak : 0.28 + 0.08 * peak

    const shift =
      day && actor.id && rank >= 0.06
        ? 0.06 +
          ((rank -
            0.06 +
            0.94 * dailySample(day, 'car', 'arrivals', actor.worldSeed)) %
            0.94)
        : rank

    return shift < evening * demand
  }

  return rank < evening
}

export function finishesEveningWalk(
  civil: number,
  seconds: number,
  lastArrival = 23,
) {
  const hour = hourOfDay(civil)

  const clock = hour < lastArrival - 24 ? hour + 24 : hour

  return clock >= startOfMorningWalks && clock + seconds / 15 < lastArrival
}

const dispatchDays = new WeakMap<
  ScheduledActor,
  { date: number; clock: number }
>()

export function firstDepartureClock(actor: ScheduledActor, civil: number) {
  // Unscheduled actors have no departure on the service clock.
  if (actor.entryClock == null || actor.id == null) return NaN

  const date = Math.floor(civil / 24)
  let dispatch = dispatchDays.get(actor)

  if (dispatch?.date !== date) {
    dispatch = {
      date,
      clock:
        actor.entryClock +
        1.2 * dailySample(date, actor.id, 'dispatch', actor.worldSeed),
    }
    dispatchDays.set(actor, dispatch)
  }

  return dispatch.clock
}

export function canDepart(
  actor: ScheduledActor,
  civil: number,
  pose: DeparturePose,
) {
  const hour = hourOfDay(civil)

  if (!admits(actor, civil, pose.secondsToSeat)) return false
  if (
    pose.secondsToDestination != null &&
    actor.service &&
    actor.service.rank >= 0.008
  ) {
    const lateWalk = actor.kind === 'student' && (hour >= 17 || hour < 2)

    return finishesEveningWalk(
      civil,
      pose.secondsToDestination,
      lateWalk ? 26 : 23,
    )
  }
  if (
    actor.lineNumber &&
    hour < simulationStartHour + firstDepartureClock(actor, civil) / 15
  )
    return false
  if (
    !actor.service ||
    !actor.cruise ||
    (actor.kind === 'car' && actor.service.rank < 0.003)
  )
    return true

  const lastArrival =
    actor.kind === 'car' ? 21.75 : actor.kind === 'shuttle' ? shuttleCloses : 23

  const distance = pose.hidden ? 0 : (pose.roadAlong ?? pose.distance ?? 0)
  const dwell = pose.dwellToExit ?? 0

  if (!actor.path && pose.secondsToExit == null) return false

  const driving =
    pose.secondsToExit == null && actor.path
      ? (actor.path.length - distance) / actor.cruise
      : (pose.secondsToExit ?? 0) - dwell

  // Reserve time for traffic before dispatch. When seeking the clock, a bus
  // or van already on its route follows its remaining scheduled journey.
  const underway =
    distance > 0 && (actor.kind === 'shuttle' || actor.kind === 'van')

  const run = actor.lineNumber ? pose.timetable : undefined

  if (run?.lastDoorsClose != null && pose.secondsToExit != null) {
    // The last advertised stop closes by 22:00. A coach that has finished
    // serving it still drives the remaining road to the edge of the map.
    const remaining = pose.secondsToExit - (run.end - run.lastDoorsClose)
    const last = run.stops[run.stops.length - 1].along

    const crossings = underway
      ? 0
      : (run.road.junctions ?? []).filter((j) => j.distance < last).length

    return (
      hour +
        (Math.max(0, remaining) + crossings * stopDelay(actor.cruise)) / 15 <
      lastArrival
    )
  }

  const junctions = actor.lineNumber && (pose.road ?? actor.path)?.junctions

  const allowance = junctions
    ? junctions.length * stopDelay(actor.cruise)
    : 0.6 * driving

  const trip = driving + dwell + (underway ? 0 : allowance)

  return hour + trip / 15 < lastArrival
}
