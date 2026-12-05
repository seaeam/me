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

  const { rank } = actor.service

  if (actor.kind === 'shuttle')
    return hour >= shuttleOpens && hour < shuttleCloses

  if (hour < startOfMorningWalks || hour >= 23)
    return actor.kind === 'student'
      ? rank < 0.008
      : rank < 0.003 && actor.kind === 'car'

  const evening =
    hour >= 19.5
      ? Math.max(0.02, (23 - hour) / 3.5)
      : hour < 7
        ? (hour - startOfMorningWalks) / 1.25
        : 1

  if (actor.kind === 'student')
    return (
      rank < evening * bellAt(civil).demand * (dayType === 'holiday' ? 0.64 : 1)
    )
  if (actor.kind === 'car') return rank < evening * (dayOff ? 0.15 : 0.25)

  return rank < evening
}

export function finishesEveningWalk(civil, seconds) {
  const hour = hourOfDay(civil)

  return hour >= startOfMorningWalks && hour + seconds / 15 < 23
}

export function canDepart(actor, civil, pose) {
  const hour = hourOfDay(civil)

  if (!admits(actor, civil, pose.secondsToSeat)) return false
  if (pose.secondsToDestination != null && actor.service?.rank >= 0.008)
    return finishesEveningWalk(civil, pose.secondsToDestination)
  if (actor.lineNumber && hour < simulationStartHour + actor.entryClock / 15)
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
