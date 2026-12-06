import { dormEveningDelay } from '../sim/residence-hours'
import {
  bellAt,
  hourOfDay,
  lastBell,
  lastLesson,
  teachingActivity,
  isTeachingDay,
  type LessonPeriod,
  type LessonAction,
} from '../sim/teaching-day'

export type VenueUse =
  | 'reading'
  | 'lunch'
  | 'class'
  | 'dorm'
  | 'hotel'
  | 'office'
  | 'lab'
  | 'clinic'
  | 'gym'
  | 'auditorium'
  | 'home'
  | 'foyer'
  | 'shop'

interface VenuePlace {
  kind?: string
  name?: string
  mobile?: boolean
  use?: string
  groundFloorUse?: VenueUse
  sportsFloors?: readonly string[]
}
type VenueAction =
  | VenueUse
  | LessonAction
  | 'sleeping'
  | 'mealPrep'
  | 'shopPrep'
  | 'libraryPrep'
  | 'openingPrep'
  | 'closing'
  | 'closed'
  | 'shopOpen'
  | 'training'
  | 'enter'
  | 'leave'

export interface VenueActivity {
  open: boolean
  action: VenueAction | null
  period?: LessonPeriod | null
  phase: number
  completed: number
}

export function exteriorOnly(place?: VenuePlace | null) {
  return place?.kind === 'building' && !place.name?.trim()
}

export function venueKind(place: VenuePlace): VenueUse | null {
  if (place.mobile || exteriorOnly(place)) return null

  const name = place.name ?? ''

  if (/图书馆/.test(name) || place.use === 'library') return 'reading'
  if (place.use === 'canteen' || /餐厅|食堂|美食城/.test(name)) return 'lunch'
  if (/教学楼|长波楼/.test(name)) return 'class'

  if (place.kind !== 'building') return null
  if (/宿舍|苑.*舍/.test(name) || place.use === 'dormitory') return 'dorm'
  if (/宾馆/.test(name)) return 'hotel'
  if (place.use === 'college_office' || place.name === '宜伦楼') return 'office'
  if (/实验|信科|学院/.test(name)) return 'lab'
  if (/医院/.test(name) || place.use === 'hospital') return 'clinic'
  if (/风雨操场|体育馆/.test(name)) return 'gym'
  if (/报告厅/.test(name)) return 'auditorium'
  if (
    /住宅|香樟园|茶花园/.test(name) ||
    ['residential', 'apartments', 'house'].includes(place.use ?? '')
  )
    return 'home'
  if (place.use === 'university') return 'office'

  return 'foyer'
}

export function floorUse(place: VenuePlace, floor?: number) {
  return (floor === 1 && place.groundFloorUse) || venueKind(place)
}

const closing: Partial<Record<VenueUse, number>> = {
  lunch: 21,
  reading: 22,
  class: 21.5,
  auditorium: 21.5,
  lab: 21.5,
  office: 19,
  gym: 21,
  clinic: 20,
  foyer: 20,
}

export const residentialKind = (
  kind: string | null,
): kind is 'dorm' | 'home' | 'hotel' =>
  kind === 'dorm' || kind === 'home' || kind === 'hotel'

export const publicOpening = 7

const openingActions: Partial<Record<VenueUse, VenueAction>> = {
  lunch: 'mealPrep',
  shop: 'shopPrep',
  reading: 'libraryPrep',
}

// Simulated preparation before students arrive for breakfast or a morning visit.
export function openingProgress(kind: VenueUse | null, hour: number) {
  const lead = kind === 'lunch' ? 0.5 : 0.25

  return Math.max(0, Math.min(1, (hour - (publicOpening - lead)) / lead))
}

export function closingHour(place: VenuePlace, floor?: number, civil = 0) {
  const kind = venueKind(place)

  const until = (kind && closing[kind]) ?? 22

  if (kind === 'class' && isTeachingDay(civil))
    return Math.max(until, lastBell(place, floor) + 0.25)

  return until
}

export function venueOpen(civil: number, place: VenuePlace, floor?: number) {
  if (exteriorOnly(place)) return false

  const hour = hourOfDay(civil)

  return hour >= publicOpening && hour < closingHour(place, floor, civil)
}

// Allow a quarter-hour for the last occupants to leave after admission ends.
export function acceptsVisits(
  civil: number,
  place: VenuePlace,
  floor?: number,
  travelHours = 0,
) {
  if (exteriorOnly(place)) return false

  const hour = hourOfDay(civil)

  return (
    hour >= publicOpening &&
    hour + travelHours < closingHour(place, floor, civil) - 0.25
  )
}

// Each public venue runs a fictional programme shared by its visitors.
export function venueActivity(
  place: VenuePlace,
  seconds: number,
  civil: number,
  floor?: number,
): VenueActivity {
  if (exteriorOnly(place))
    return { open: false, action: null, phase: 0, completed: 0 }

  const hour = hourOfDay(civil)
  const kind = floorUse(place, floor)
  const period = kind === 'lunch' ? 24 : 32
  const phase = (seconds % period) / period
  const open = venueOpen(civil, place, floor)
  const completed = Math.floor(seconds / period)

  if (residentialKind(kind))
    return {
      open: true,
      action:
        hour >= 23.5 + dormEveningDelay(place, civil) || hour < 6.5
          ? 'sleeping'
          : kind,
      phase,
      completed,
    }

  const prepared = openingProgress(kind, hour)

  if (hour < publicOpening && prepared > 0)
    return {
      open: false,
      action: (kind && openingActions[kind]) ?? 'openingPrep',
      phase: prepared,
      completed,
    }
  if (open && !acceptsVisits(civil, place, floor))
    return {
      open,
      action: 'closing',
      phase: 1 - (closingHour(place, floor, civil) - hour) / 0.25,
      completed,
    }

  if (open && kind === 'class') {
    const bell = bellAt(civil)

    const period =
      bell.period && bell.period.number <= lastLesson(place, floor)
        ? bell.period
        : null

    return {
      open,
      action: teachingActivity(bell, place, floor),
      period,
      phase,
      completed,
    }
  }

  const action = !open
    ? 'closed'
    : kind === 'shop'
      ? 'shopOpen'
      : place.sportsFloors
        ? 'training'
        : phase < 0.18
          ? 'enter'
          : phase > 0.8
            ? 'leave'
            : kind

  return { open, action, phase, completed }
}
