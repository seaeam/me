import { acceptsVisits } from './venues'

// These cohorts belong to the fictional six-minute teaching day. A clock
// change can seek the timetable; ordinary motion finishes at a trip endpoint.
export function admits(actor, hour) {
  if (actor.visit) return acceptsVisits(hour, actor.visit.place)
  if (!actor.service) return true

  const { rank } = actor.service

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

  const student = actor.kind === 'student'

  const classHour =
    (hour >= 7.75 && hour < 12.2) || (hour >= 13.75 && hour < 18.2)

  const bell = hour % 1 >= 0.73 || hour % 1 < 0.12

  const demand = student
    ? classHour
      ? bell
        ? 0.98
        : 0.38
      : 0.64
    : actor.kind === 'car'
      ? 0.25
      : 1

  return rank < evening * demand
}

export function canDepart(actor, hour, distance = 0) {
  if (!admits(actor, hour)) return false
  if (
    !actor.service ||
    !actor.cruise ||
    (actor.kind === 'car' && actor.service.rank < 0.003)
  )
    return true

  const lastArrival = actor.kind === 'car' ? 21.75 : 23
  const driving = (actor.path.length - distance) / actor.cruise
  // Reserve time for traffic before dispatch. When seeking the clock, a bus
  // or van already on its route follows its remaining scheduled journey.
  const allowance = distance > 0 && actor.scheduledDwell ? 1 : 1.6
  const trip = allowance * driving + (actor.scheduledDwell ?? 0)

  return hour + trip / 15 < lastArrival
}
