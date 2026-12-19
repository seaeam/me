import type { TrafficPath } from '../traffic/traffic-types'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { chairWalk, chairFront, chairTime, indoorPace } from './chair-motion'
import { dailySample } from '../../kernel/daily-variation'
import { hourOfDay, isTeachingDay } from '../teaching-day'

type Meal = 'lunch' | 'supper'

export interface AisleReservation {
  path: TrafficPath
  bathroomPath?: TrafficPath
  earliest: number
  studySeat: boolean
  delay: number
  studyDelay: number
  options?: Record<Meal, { slot: AisleReservation; midpoint: number }[]>
  washroomDay?: number
  washroomMeal?: Meal
  midpoint?: number | null
}

// The first metre beyond the classroom door stays clear as a through aisle.
// The cubicle entrance faces that aisle. Its privacy wall hides the last step.
export function washroomBay(): [string, Part][] {
  const screens = new Part(),
    sinks = new Part()

  screens.box(-0.74, 1.25, 0, 0.1, 1.6, 1.67)
  screens.box(0.74, 1.25, 0, 0.1, 1.6, 1.67)
  screens.box(-0.74, 2.76, 0, 1.58, 0.1, 1.67)
  screens.box(0.28, 1.25, 0, 0.46, 0.08, 1.67)
  screens.box(-0.32, 2.35, 0.1, 0.65, 0.48, 0.33)
  screens.box(-0.32, 2.68, 0.43, 0.65, 0.08, 0.47)
  sinks.box(0.9, 2.27, 0.79, 1.1, 0.51, 0.08)
  sinks.box(1.06, 2.39, 0.87, 0.72, 0.29, 0.025, 'g')
  sinks.box(1.38, 2.66, 0.87, 0.05, 0.06, 0.17)
  sinks.box(1.38, 2.5, 1.01, 0.05, 0.19, 0.04)
  sinks.box(0.95, 2.74, 1.12, 1, 0.04, 0.62, 'g')

  return [
    ['washroom-cubicle', screens],
    ['washroom-basins', sinks],
  ]
}

const intervals = { lunch: [11 + 55 / 60, 14], supper: [17 + 55 / 60, 19] }
const stand = chairTime - chairFront / indoorPace

function position(slot: AisleReservation, seconds: number) {
  if (seconds <= 0 || slot.studySeat) return slot.path.at(0)

  const motion = chairWalk(slot.path, 0, seconds, false, indoorPace)

  return motion.distance < slot.path.length
    ? slot.path.at(motion.distance)
    : null
}

function clearsAisle(
  path: TrafficPath,
  peers: AisleReservation[],
  half: number,
  centre: number,
  gap: number,
  lecturer?: TrafficPath,
) {
  for (let step = -half; step <= half; step += 0.12) {
    const motion = chairWalk(
      path,
      0,
      half - Math.abs(step),
      step > 0,
      indoorPace,
    )

    if (motion.distance >= path.length) continue

    const p = path.at(motion.distance)
    const clock = centre + step

    if (lecturer) {
      const distance = Math.min(clock, gap - clock) * indoorPace

      if (distance < lecturer.length) {
        const q = lecturer.at(distance)

        if (Math.hypot(p.x - q.x, p.y - q.y) < 0.57) return false
      }
    }

    for (const peer of peers) {
      const q = position(peer, Math.min(clock, gap - clock) - peer.delay)

      if (q && Math.hypot(p.x - q.x, p.y - q.y) < 0.57) return false
    }
  }

  return true
}

// Try the trip against both waves of traffic already booked in this aisle.
// No trip is scheduled when the student cannot return before the next class.
export function scheduleWashroom(
  reservations: AisleReservation[],
  lecturer?: TrafficPath,
) {
  const candidates = reservations
    .filter((slot): slot is AisleReservation & { bathroomPath: TrafficPath } =>
      Boolean(slot.bathroomPath),
    )
    .slice(0, 3)

  if (!candidates.length) return

  const options: NonNullable<AisleReservation['options']> = {
    lunch: [],
    supper: [],
  }

  for (const meal of ['lunch', 'supper'] as const) {
    const [start, end] = intervals[meal]
    const gap = (end - start) * 15

    for (const slot of candidates) {
      const path = slot.bathroomPath
      const travel = stand + path.length / indoorPace
      const half = travel + 0.8
      const peers = reservations.filter((peer) => peer !== slot)

      for (let centre = half + 0.2; centre < gap - half; centre += 0.4) {
        if (clearsAisle(path, peers, half, centre, gap, lecturer))
          options[meal].push({ slot, midpoint: start + centre / 15 })
      }
    }
  }

  for (const slot of candidates) slot.options = options
}

export function washroomVisit(
  civil: number,
  key: string,
  slot: AisleReservation,
  duration: number,
  worldSeed?: string,
) {
  if (!slot.options || !isTeachingDay(civil)) return

  const hour = hourOfDay(civil)
  const meal = hour < 14 ? 'lunch' : 'supper'
  const [start, end] = intervals[meal]
  const options = slot.options[meal]

  if (hour < start || hour >= end || !options.length) return

  const date = Math.floor(civil / 24)

  if (slot.washroomDay !== date || slot.washroomMeal !== meal) {
    slot.washroomDay = date
    slot.washroomMeal = meal

    const choice =
      options[
        Math.floor(dailySample(date, key, meal, worldSeed) * options.length)
      ]

    slot.midpoint = choice.slot === slot ? choice.midpoint : null
  }
  if (slot.midpoint == null) return

  const offset = (hour - slot.midpoint) * 15
  const seconds = duration + 0.8 - Math.abs(offset)

  if (seconds <= 0) return

  return { seconds, returning: offset > 0 }
}
