import { acceptsVisits } from './venues'
import { bellAt } from './teaching-day'

// All four published campus shuttle lines share these operating hours.
export const shuttleOpens = 7.5

const shuttleCloses = 22

// These cohorts belong to the fictional six-minute teaching day. A clock
// change can seek the timetable; ordinary motion finishes at a trip endpoint.
export function admits(actor, hour) {
  if (actor.visit) return acceptsVisits(hour, actor.visit.place)
  if (!actor.service) return true

  const { rank } = actor.service

  if (
    actor.kind === 'shuttle' &&
    (hour < shuttleOpens || hour >= shuttleCloses)
  )
    return false

  if (hour < 5.75 || hour >= 23)
    return actor.kind === 'student'
      ? rank < 0.008
      : rank < 0.003 && actor.kind === 'car'

  const evening =
    hour >= 19.5
      ? Math.max(0.02, (23 - hour) / 3.5)
      : hour < 7
        ? (hour - 5.75) / 1.25
        : 1

  const demand =
    actor.kind === 'student'
      ? bellAt(hour).demand
      : actor.kind === 'car'
        ? 0.25
        : 1

  return rank < evening * demand
}

export function canDepart(actor, hour, pose) {
  if (!admits(actor, hour)) return false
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

  const trip = (underway ? 1 : 1.6) * driving + dwell

  return hour + trip / 15 < lastArrival
}
