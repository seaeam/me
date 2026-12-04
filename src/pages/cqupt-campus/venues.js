import {
  bellAt,
  hourOfDay,
  lastBell,
  lastLesson,
  teachingActivity,
  weekday,
} from './teaching-day'

export function venueKind(place) {
  if (/图书馆/.test(place.name) || place.use === 'library') return 'reading'
  if (place.use === 'canteen' || /餐厅|食堂|美食城/.test(place.name))
    return 'lunch'
  if (/教学楼|长波楼/.test(place.name)) return 'class'

  if (place.kind !== 'building') return null
  if (/宿舍|苑.*舍/.test(place.name) || place.use === 'dormitory') return 'dorm'
  if (/宾馆/.test(place.name)) return 'hotel'
  if (place.use === 'college_office') return 'office'
  if (/实验|信科|学院/.test(place.name)) return 'lab'
  if (/医院/.test(place.name) || place.use === 'hospital') return 'clinic'
  if (/风雨操场|体育馆/.test(place.name)) return 'gym'
  if (/报告厅/.test(place.name)) return 'class'
  if (
    /住宅|香樟园|茶花园/.test(place.name) ||
    ['residential', 'apartments', 'house'].includes(place.use)
  )
    return 'home'
  if (place.use === 'university') return 'office'

  return 'foyer'
}

const closing = {
  lunch: 21,
  reading: 22,
  class: 21.5,
  lab: 21.5,
  office: 19,
  gym: 21,
  clinic: 20,
  foyer: 20,
}

export const residentialKind = (kind) =>
  ['dorm', 'home', 'hotel'].includes(kind)

export function closingHour(place, floor, civil = 0) {
  const kind = venueKind(place)

  if (kind === 'class' && weekday(civil) < 5)
    return Math.max(closing.class, lastBell(place, floor) + 0.25)

  return closing[kind] ?? 22
}

export function venueOpen(civil, place, floor) {
  const hour = hourOfDay(civil)

  return hour >= 7 && hour < closingHour(place, floor, civil)
}

// Allow a quarter-hour for the last occupants to leave after admission ends.
export function acceptsVisits(civil, place, floor) {
  const hour = hourOfDay(civil)

  return hour >= 7 && hour < closingHour(place, floor, civil) - 0.25
}

// Each public venue runs a fictional programme shared by its visitors.
export function venueActivity(place, seconds, civil, floor) {
  const hour = hourOfDay(civil)
  const kind = venueKind(place)
  const period = kind === 'lunch' ? 24 : 32
  const phase = (seconds % period) / period
  const open = venueOpen(civil, place, floor)
  const completed = Math.floor(seconds / period)

  if (residentialKind(kind))
    return {
      open: true,
      action: hour >= 23.5 || hour < 6.5 ? 'sleeping' : kind,
      phase,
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
    : floor === 1 && place.groundFloorUse === 'shop'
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
