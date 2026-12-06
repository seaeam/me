import { dailySample } from './daily-variation'
import { acceptsVisits, venueKind } from './venues'
import { stopDelay } from './driving-profile'
import {
  bellAt,
  hourOfDay,
  campusDayType,
  simulationStartHour,
} from './teaching-day'

// All four published campus shuttle lines share these operating hours.
export const shuttleOpens = 7.5

const shuttleCloses = 22

export const startOfMorningWalks = 5.75

// These cohorts belong to the fictional six-minute teaching day. A clock
// change can seek the timetable; ordinary motion finishes at a trip endpoint.
const walkingDays = new WeakMap()

function walkingRank(actor, civil) {
  const rank = actor.service.rank

  // Keep regular late-night walkers on their existing permissive shift.
  if (!actor.id || rank < 0.008) return rank

  const date = Math.floor(civil / 24)
  let shift = walkingDays.get(actor)

  if (shift?.date !== date) {
    shift = {
      date,
      scale:
        0.92 +
        0.16 * dailySample(date, actor.id, 'walk demand', actor.worldSeed),
    }
    walkingDays.set(actor, shift)
  }

  return rank + Math.min(rank, 1 - rank) * (shift.scale - 1)
}

function walkingDemand(actor, civil) {
  const hour = hourOfDay(civil)

  if (hour >= 2 && hour < startOfMorningWalks) return actor.service.rank < 0.008

  // The return journey belongs to the evening it started on, including the
  // hours after midnight on the next calendar date.
  const evening = hour < 2 ? civil - 24 : civil
  const type = campusDayType(evening)
  const peak = type === 'workday' ? 0.82 : type === 'weekend' ? 0.74 : 0.66
  const rank = walkingRank(actor, evening)

  if (hour >= 18.5 || hour < 2) {
    const since = Math.max(0, (hour < 2 ? 24 + hour : hour) - 23)
    const share = 0.008 + (peak - 0.008) * (1 - since / 3) ** 1.35

    return rank < share
  }

  const morning = Math.min(1, (hour - startOfMorningWalks) / 1.25)

  const scheduled =
    morning * bellAt(civil).demand * (type === 'holiday' ? 0.64 : 1)

  const afterClass = peak * Math.max(0, (hour - 17) / 1.5)

  return rank < Math.max(scheduled, afterClass)
}

export function admits(actor, civil, secondsToSeat = 0) {
  const hour = hourOfDay(civil)
  const dayType = campusDayType(civil)
  const dayOff = dayType !== 'workday'

  if (actor.visit) {
    if (
      dayOff &&
      venueKind(actor.visit.place) === 'class' &&
      actor.service?.rank >= 0.5
    )
      return false

    return acceptsVisits(civil, actor.visit.place, 1, secondsToSeat / 15)
  }
  if (!actor.service) return true

  if (actor.kind === 'student') return walkingDemand(actor, civil)

  const { rank } = actor.service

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

  if (actor.kind === 'car') return rank < evening * (dayOff ? 0.15 : 0.25)

  return rank < evening
}

export function finishesEveningWalk(civil, seconds, lastArrival = 23) {
  const hour = hourOfDay(civil)

  const clock = hour < lastArrival - 24 ? hour + 24 : hour

  return clock >= startOfMorningWalks && clock + seconds / 15 < lastArrival
}

const dispatchDays = new WeakMap()

export function firstDepartureClock(actor, civil) {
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

export function canDepart(actor, civil, pose) {
  const hour = hourOfDay(civil)

  if (!admits(actor, civil, pose.secondsToSeat)) return false
  if (pose.secondsToDestination != null && actor.service?.rank >= 0.008) {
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

  const driving =
    pose.secondsToExit != null
      ? pose.secondsToExit - dwell
      : (actor.path.length - distance) / actor.cruise

  // Reserve time for traffic before dispatch. When seeking the clock, a bus
  // or van already on its route follows its remaining scheduled journey.
  const underway =
    distance > 0 && (actor.kind === 'shuttle' || actor.kind === 'van')

  const run = actor.lineNumber && pose.timetable

  if (run?.lastDoorsClose != null) {
    // The last advertised stop closes by 22:00. A coach that has finished
    // serving it still drives the remaining road to the edge of the map.
    const remaining = pose.secondsToExit - (run.end - run.lastDoorsClose)
    const last = run.stops.at(-1).along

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
