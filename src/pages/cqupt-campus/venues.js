import { dormEveningDelay } from './residence-hours'
import {
  bellAt,
  hourOfDay,
  lastBell,
  lastLesson,
  teachingActivity,
  isTeachingDay,
} from './teaching-day'

export function exteriorOnly(place) {
  return place?.kind === 'building' && !place.name?.trim()
}

export function venueKind(place) {
  if (place.mobile || exteriorOnly(place)) return null
  if (/图书馆/.test(place.name) || place.use === 'library') return 'reading'
  if (place.use === 'canteen' || /餐厅|食堂|美食城/.test(place.name))
    return 'lunch'
  if (/教学楼|长波楼/.test(place.name)) return 'class'

  if (place.kind !== 'building') return null
  if (/宿舍|苑.*舍/.test(place.name) || place.use === 'dormitory') return 'dorm'
  if (/宾馆/.test(place.name)) return 'hotel'
  if (place.use === 'college_office' || place.name === '宜伦楼') return 'office'
  if (/实验|信科|学院/.test(place.name)) return 'lab'
  if (/医院/.test(place.name) || place.use === 'hospital') return 'clinic'
  if (/风雨操场|体育馆/.test(place.name)) return 'gym'
  if (/报告厅/.test(place.name)) return 'auditorium'
  if (
    /住宅|香樟园|茶花园/.test(place.name) ||
    ['residential', 'apartments', 'house'].includes(place.use)
  )
    return 'home'
  if (place.use === 'university') return 'office'

  return 'foyer'
}

export function floorUse(place, floor) {
  return (floor === 1 && place.groundFloorUse) || venueKind(place)
}

const closing = {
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

export const residentialKind = (kind) =>
  ['dorm', 'home', 'hotel'].includes(kind)

export const publicOpening = 7

const openingActions = {
  lunch: 'mealPrep',
  shop: 'shopPrep',
  reading: 'libraryPrep',
}

// Simulated preparation before students arrive for breakfast or a morning visit.
export function openingProgress(kind, hour) {
  const lead = kind === 'lunch' ? 0.5 : 0.25

  return Math.max(0, Math.min(1, (hour - (publicOpening - lead)) / lead))
}

export function closingHour(place, floor, civil = 0) {
  const kind = venueKind(place)

  if (kind === 'class' && isTeachingDay(civil))
    return Math.max(closing.class, lastBell(place, floor) + 0.25)

  return closing[kind] ?? 22
}

export function venueOpen(civil, place, floor) {
  if (exteriorOnly(place)) return false

  const hour = hourOfDay(civil)

  return hour >= publicOpening && hour < closingHour(place, floor, civil)
}

// Allow a quarter-hour for the last occupants to leave after admission ends.
export function acceptsVisits(civil, place, floor, travelHours = 0) {
  if (exteriorOnly(place)) return false

  const hour = hourOfDay(civil)

  return (
    hour >= publicOpening &&
    hour + travelHours < closingHour(place, floor, civil) - 0.25
  )
}

// Each public venue runs a fictional programme shared by its visitors.
export function venueActivity(place, seconds, civil, floor) {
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
      action: openingActions[kind] ?? 'openingPrep',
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
