import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { hourOfDay, lastBell, lessonRecess, weekday } from './teaching-day'
import { publicOpening, closingHour } from './venues'

// The small desk-side step clears the chair back before crossing the row.
export function rowExit([x, y], chairSpacing) {
  const side = x - (Math.sign(x) * chairSpacing) / 2

  return [
    [side, y],
    [side, y + 0.5],
    [Math.sign(x) * 0.26, y + 0.5],
  ]
}

const pace = 1.35
const stand = 0.55

// Reserve the shared aisle once when the cutaway is built. Reading the same
// schedule backwards also keeps returning classmates apart.
function reserveAisle(schedule, path, earliest) {
  const { slots } = schedule
  const interval = 0.1
  const count = Math.ceil((stand + path.length / pace) / interval)

  const steps = Array.from({ length: count }, (_, i) =>
    path.at(Math.max(0, (i * interval - stand) * pace)),
  )

  let start = Math.round(earliest / interval)

  while (
    steps.some((p, i) =>
      slots[start + i]?.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.55),
    )
  )
    start++
  for (const [i, p] of steps.entries()) (slots[start + i] ??= []).push(p)

  schedule.duration = slots.length * interval

  return start * interval
}

export function classroomSchedule(place, floor) {
  const lessons = { slots: [], duration: 0 },
    study = { slots: [], duration: 0 }

  return {
    reserve(path, earliest, studySeat) {
      return {
        delay: reserveAisle(lessons, path, earliest),
        studyDelay: studySeat ? reserveAisle(study, path, earliest) : 0,
      }
    },
    finish() {
      const bell = lastBell(place, floor)
      const available = (closingHour(place, floor) - bell) * 15

      // When the two departures overlap, dismiss everyone on the same bell
      // and use the aisle reservations made for the whole class.
      this.sharedExitHour =
        available < lessons.duration + study.duration ? bell : null
      this.studyDuration = study.duration
      lessons.slots.length = study.slots.length = 0
    },
  }
}

export function classroomWalk(
  seat,
  turns,
  { depth, world, bearing, floorHeight },
  schedule,
  earliest,
  studySeat,
) {
  const aisle = turns.at(-1)[0]
  const path = new Path([seat, ...turns, [aisle, depth / 2 + 0.14]], 0.08)
  const { delay, studyDelay } = schedule.reserve(path, earliest, studySeat)

  const route = {
    length: path.length,
    at(d) {
      const p = path.at(d)
      const [x, y] = world(p.x, p.y)

      return { x, y, h: bearing + p.h }
    },
    heightAt(d) {
      return floorHeight?.(path.at(d).y) ?? 0
    },
  }

  const duration = stand + path.length / pace

  return (civil, place, storey) => {
    let seconds, returning

    if (studySeat) {
      const hour = hourOfDay(civil)
      const since = (hour - publicOpening) * 15
      const until = (closingHour(place, storey, civil) - hour) * 15

      returning = since < until
      seconds =
        !returning && weekday(civil) < 5 && schedule.sharedExitHour != null
          ? (hour - schedule.sharedExitHour) * 15 - delay
          : schedule.studyDuration - Math.min(since, until) - studyDelay
    } else {
      if (weekday(civil) >= 5) return null

      const recess = lessonRecess(civil, place, storey)

      if (!recess || recess.since + recess.until < 2 * (duration + delay))
        return null

      returning = recess.until < recess.since
      seconds = Math.min(recess.since, recess.until) - delay
    }
    if (seconds <= 0) {
      if (returning || hourOfDay(civil) < closingHour(place, storey, civil))
        return null

      // Admissions may end while a student is still waiting for the aisle.
      return {
        ...route.at(0),
        h: bearing + seat[2],
        z: (seat[3] ?? 0) - 0.39,
        seated: true,
        activity: 'leave',
      }
    }

    const distance = Math.min(
      path.length,
      Math.max(0, (seconds - stand) * pace),
    )

    const p = route.at(distance)
    const k = Math.min(1, seconds / stand)
    const heading = p.h + (returning ? Math.PI : 0)
    const angle = heading - (bearing + seat[2])

    return {
      ...p,
      route,
      distance,
      returning,
      z: route.heightAt(distance) - (1 - k) * 0.39,
      h: bearing + seat[2] + k * Math.atan2(Math.sin(angle), Math.cos(angle)),
      activity: returning ? 'enter' : 'leave',
      speed: distance > 0 && distance < path.length ? pace : 0,
      hidden: distance >= path.length,
    }
  }
}
