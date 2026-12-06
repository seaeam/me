import { dailySample } from './daily-variation'
import { campusDayType, hourOfDay } from './teaching-day'

function peakHours(civil) {
  const hour = hourOfDay(civil)

  return (
    (hour >= 7.5 && hour <= 10) ||
    (hour >= 11.5 && hour < 13) ||
    (hour >= 16.25 && hour < 18.5)
  )
}

export function travelsToday(civil, rider, cycle, worldSeed) {
  const workday = campusDayType(civil) === 'workday'
  const demand = workday ? (peakHours(civil) ? 0.9 : 0.6) : 0.38

  return (
    dailySample(Math.floor(civil / 24), rider, 'board-' + cycle, worldSeed) <
    demand
  )
}

// These riders boarded before the visible section and stay aboard until its exit.
export function throughPassengers(civil, bus, cycle, inbound, worldSeed) {
  const day = Math.floor(civil / 24)
  const workday = campusDayType(civil) === 'workday'
  const peak = peakHours(civil)

  const base = workday ? (peak ? 9 : 4) : 2
  const spread = workday && peak ? 8 : 6

  const sample = dailySample(
    day,
    bus,
    'through-' + Number(inbound) + '-' + cycle,
    worldSeed,
  )

  return base + Math.floor(spread * sample)
}
