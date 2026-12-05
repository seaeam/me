export const simulationStartHour = 10

export const simulationDate = Date.UTC(2026, 11, 4)

const firstWeekday = (new Date(simulationDate).getUTCDay() + 6) % 7

// Bell times in Redrock's public CyxbsMobile timetable. Which rooms have
// lessons, and how many people change buildings on each bell, are simulated.
const starts = [
  [8, 0],
  [8, 55],
  [10, 15],
  [11, 10],
  [14, 0],
  [14, 55],
  [16, 15],
  [17, 10],
  [19, 0],
  [19, 55],
  [20, 50],
  [21, 45],
]

const periods = starts.map(([hour, minute], i) => {
  const start = hour * 60 + minute

  return { number: i + 1, start, end: start + 45 }
})

const eveningClasses = new Map([
  ['第四教学楼', 10],
  ['第五教学楼', 10],
  ['第九教学楼', 12],
])

export function lastLesson(place, floor = 1) {
  const last = eveningClasses.get(place.name) ?? 8

  if (floor > 2) return 8

  return floor === 2 ? Math.min(last, 10) : last
}

export function lastBell(place, floor) {
  return periods[lastLesson(place, floor) - 1].end / 60
}

// The traffic solver can ask about hundreds of travellers on one tick.
const minutes = Array.from({ length: 1440 }, (_, m) => {
  const next = periods.find((p) => m < p.end)
  const previous = periods[(next?.number ?? 13) - 2]

  if (next && m >= next.start)
    return { action: 'class', period: next, demand: 0.38 }

  const since = previous ? m - previous.end : Infinity
  const until = next ? next.start - m : Infinity
  const short = previous && next && next.start - previous.end === 10

  const action =
    !previous || !next
      ? 'selfStudy'
      : next.number === 5
        ? 'midday'
        : next.number === 9
          ? 'supper'
          : short
            ? 'shortBreak'
            : 'break'

  const demand = short ? 0.54 : since < 12 || until <= 12 ? 0.98 : 0.64

  return { action, period: next, demand }
})

// The fictional week opens on Friday morning. Civil hours keep advancing
// when the clock crosses midnight or the visitor skips ahead while paused.
export function weekday(civil) {
  return (((firstWeekday + Math.floor(civil / 24)) % 7) + 7) % 7
}

// The scene starts on 4 December 2026. The next published holiday calendar
// is the State Council's 2027 schedule (国办发明电〔2026〕10号).
const days = new Map()

function markDays(type, month, first, last = first) {
  for (let day = first; day <= last; day++) {
    const offset = (Date.UTC(2027, month - 1, day) - simulationDate) / 86400000

    days.set(offset, type)
  }
}

for (const [month, start, end] of [
  [1, 1, 3],
  [2, 5, 13],
  [4, 3, 5],
  [5, 1, 5],
  [6, 9, 9],
  [9, 15, 15],
  [10, 1, 7],
])
  markDays('holiday', month, start, end)

for (const [month, day] of [
  [1, 31],
  [2, 14],
  [5, 8],
  [9, 26],
  [10, 9],
])
  markDays('workday', month, day)

export function campusDayType(civil) {
  return (
    days.get(Math.floor(civil / 24)) ??
    (weekday(civil) < 5 ? 'workday' : 'weekend')
  )
}

export function isTeachingDay(civil) {
  return campusDayType(civil) === 'workday'
}

export function hourOfDay(civil) {
  return civil < 0 ? ((civil % 24) + 24) % 24 : civil % 24
}

const weekendStudy = { action: 'selfStudy', period: null, demand: 0.3 }
const weekendMeal = { action: 'midday', period: null, demand: 0.55 }
const weekendSupper = { ...weekendMeal, action: 'supper' }

export function bellAt(civil) {
  const m = Math.min(1439, Math.floor(hourOfDay(civil) * 60 + 1e-8))

  if (!isTeachingDay(civil)) {
    if (m >= 690 && m < 810) return weekendMeal
    if (m >= 1050 && m < 1140) return weekendSupper

    return weekendStudy
  }

  return minutes[m]
}

export function teachingActivity(bell, place, floor) {
  if (bell.action === 'supper' || bell.action === 'midday') return bell.action

  return bell.period && bell.period.number <= lastLesson(place, floor)
    ? bell.action
    : 'selfStudy'
}

// Time on either side of a recess, in simulation seconds. Treat consecutive
// lessons separated by a ten-minute break as one block in the same room.
export function lessonRecess(civil, place, floor) {
  const minute = hourOfDay(civil) * 60
  const last = lastLesson(place, floor)
  const next = bellAt(civil).period
  const upcoming = next && next.number <= last ? next : null
  const previous = periods[upcoming ? upcoming.number - 2 : last - 1]

  if (
    upcoming &&
    (minute >= upcoming.start || upcoming.start - previous?.end === 10)
  )
    return null

  const since = previous ? Math.max(0, minute - previous.end) : Infinity
  const until = upcoming ? upcoming.start - minute : Infinity

  return { since: since / 4, until: until / 4 }
}
