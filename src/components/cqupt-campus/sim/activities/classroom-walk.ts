import type {
  RoomSeat,
  PlanPoint,
  ToWorld,
} from '../../world/buildings/room-types'
import type { TrafficPath, Heading } from '../traffic/traffic-types'
import type { CampusBuilding } from '../../kernel/model-types'
import type { AisleReservation } from './classroom-washroom'
import { scheduleWashroom, washroomVisit } from './classroom-washroom'
import { CampusPath as Path } from '../traffic/campus-path'
import {
  chairFront,
  chairPath,
  chairTime,
  chairWalk,
  indoorPace as pace,
} from './chair-motion'
import {
  hourOfDay,
  lastBell,
  lessonRecess,
  isTeachingDay,
} from '../teaching-day'
import { publicOpening, closingHour } from '../../data/venues'

type ClassroomPlace = Pick<CampusBuilding, 'id' | 'name' | 'kind' | 'worldSeed'>
interface ClassSchedule {
  sharedEntry?: boolean
  sharedExitHour?: number | null
  studyDuration: number
  reserve(
    path: TrafficPath,
    earliest: number,
    studySeat: boolean,
  ): AisleReservation
  finish(teacher?: TrafficPath): void
}
type Aisle = { slots: Heading[][]; duration: number }

// The small desk-side step clears the chair back before crossing the row.
export function rowExit(
  [x, y]: PlanPoint | RoomSeat,
  chairSpacing: number,
): PlanPoint[] {
  const side = x - (Math.sign(x) * chairSpacing) / 2

  return [
    [side, y],
    [side, y + 0.5],
    [Math.sign(x) * 0.26, y + 0.5],
  ]
}

const stand = chairTime - chairFront / pace

// Reserve the shared aisle once when the cutaway is built. Reading the same
// schedule backwards also keeps returning classmates apart.
function reserveAisle(schedule: Aisle, path: TrafficPath) {
  const { slots } = schedule
  const interval = 0.1
  const count = Math.ceil((stand + path.length / pace) / interval)

  const steps = Array.from({ length: count }, (_, i) =>
    path.at(chairWalk(path, 0, i * interval, false, pace).distance),
  )

  let start = 0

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

export function classroomSchedule(
  place: ClassroomPlace,
  floor: number,
): ClassSchedule {
  const lessons: Aisle = { slots: [], duration: 0 },
    study: Aisle = { slots: [], duration: 0 }

  const reservations: AisleReservation[] = []

  return {
    studyDuration: 0,
    reserve(path, earliest, studySeat) {
      const reservation = { path, earliest, studySeat, delay: 0, studyDelay: 0 }

      reservations.push(reservation)

      return reservation
    },
    finish(teacher) {
      // The instructor is already standing. Reserve their aisle before
      // assigning any chair departures. Reverse the same order at entry.
      if (teacher) {
        const slots = lessons.slots

        for (let i = 0; i * 0.1 * pace < teacher.length; i++)
          slots.push([teacher.at(i * 0.1 * pace)])

        lessons.duration = slots.length * 0.1
      }

      // The students nearest the exit can complete even a short recess.
      reservations.sort(
        (a, b) => a.path.length - b.path.length || a.earliest - b.earliest,
      )
      for (const slot of reservations) {
        slot.delay = reserveAisle(lessons, slot.path)
        slot.studyDelay = slot.studySeat ? reserveAisle(study, slot.path) : 0
      }

      scheduleWashroom(reservations, teacher)
      reservations.length = 0

      const bell = lastBell(place, floor)
      const available = (closingHour(place, floor) - bell) * 15

      // When the two departures overlap, dismiss everyone on the same bell
      // and use the aisle reservations made for the whole class.
      this.sharedEntry =
        study.duration + lessons.duration > (8 - publicOpening) * 15
      this.sharedExitHour =
        available < lessons.duration + study.duration ? bell : null
      this.studyDuration = study.duration
      lessons.slots.length = study.slots.length = 0
    },
  }
}

export function classroomWalk(
  seat: RoomSeat,
  turns: PlanPoint[],
  {
    depth,
    world,
    bearing,
    floorHeight,
    washroom,
  }: {
    depth: number
    world: ToWorld
    bearing: number
    floorHeight?: (v: number) => number
    washroom?: boolean
  },
  schedule: ClassSchedule,
  earliest: number,
  studySeat: boolean,
) {
  const aisle = turns[turns.length - 1][0]
  const path = chairPath(seat, [...turns, [aisle, depth / 2 + 0.14]])
  const reservation = schedule.reserve(path, earliest, studySeat)

  const bathroomPath =
    washroom && studySeat
      ? chairPath(seat, [
          ...turns,
          [aisle, depth / 2 + 0.14],
          [-0.17, depth / 2 + 0.86],
          [-0.17, depth / 2 + 1.93],
        ])
      : null

  if (bathroomPath) reservation.bathroomPath = bathroomPath

  function worldRoute(track: TrafficPath) {
    return {
      length: track.length,
      at(d: number) {
        const p = track.at(d)
        const [x, y] = world(p.x, p.y)

        return { x, y, h: bearing + p.h }
      },
      heightAt(d: number) {
        return floorHeight?.(track.at(d).y) ?? 0
      },
    }
  }

  const route = worldRoute(path)
  const washroomRoute = bathroomPath && worldRoute(bathroomPath)
  const duration = stand + path.length / pace
  const tripTime = bathroomPath ? stand + bathroomPath.length / pace : 0

  return (civil: number, place: ClassroomPlace, storey: number) => {
    const { delay, studyDelay } = reservation
    let seconds, returning

    const trip =
      bathroomPath &&
      washroomVisit(
        civil,
        place.id + '/' + storey,
        reservation,
        tripTime,
        place.worldSeed,
      )

    if (trip && bathroomPath && washroomRoute) {
      const motion = chairWalk(
        bathroomPath,
        seat[2],
        trip.seconds,
        trip.returning,
        pace,
      )

      const hidden = motion.distance >= bathroomPath.length

      return {
        ...washroomRoute.at(motion.distance),
        ...motion,
        h: bearing + motion.h,
        z: washroomRoute.heightAt(motion.distance),
        route: washroomRoute,
        returning: trip.returning,
        hidden,
        activity: 'selfStudy',
        detail: hidden
          ? 'washroomBreak'
          : trip.returning
            ? 'backFromWashroom'
            : 'headingToWashroom',
      }
    }
    if (studySeat) {
      const hour = hourOfDay(civil)
      const since = (hour - publicOpening) * 15
      const until = (closingHour(place, storey, civil) - hour) * 15

      returning = since < until
      seconds =
        returning && isTeachingDay(civil) && schedule.sharedEntry
          ? (8 - hour) * 15 - delay
          : !returning &&
              isTeachingDay(civil) &&
              schedule.sharedExitHour != null
            ? (hour - schedule.sharedExitHour) * 15 - delay
            : schedule.studyDuration - Math.min(since, until) - studyDelay
    } else {
      if (!isTeachingDay(civil)) return null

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
        z: seat[3] ?? 0,
        seated: true,
        activity: 'leave',
      }
    }

    const motion = chairWalk(path, seat[2], seconds, returning, pace)
    const { distance } = motion

    return {
      ...route.at(distance),
      ...motion,
      route,
      returning,
      z: route.heightAt(distance),
      h: bearing + motion.h,
      activity: returning ? 'enter' : 'leave',
      hidden: distance >= path.length,
    }
  }
}

// The route joins the centre aisle beyond the lectern, easels or front desks.
// The same turns take the teacher to the front before the first lesson.
export function instructorWalk(
  [x, y, height, cross]: [number, number, number, number],
  depth: number,
  world: ToWorld,
  bearing: number,
  treadHeight?: (y: number) => number,
) {
  const path = new Path(
    [
      [x, y],
      [x, cross],
      [0, cross],
      [0, depth / 2 + 0.2],
    ],
    0.1,
  )

  const route = {
    length: path.length,
    at(distance: number) {
      const p = path.at(distance)
      const [x, y] = world(p.x, p.y)

      return { x, y, h: bearing + p.h }
    },
    heightAt(distance: number) {
      const p = path.at(distance)

      const podium =
        height * Math.max(0, Math.min(1, (-depth / 2 + 1.2 - p.y) / 0.16))

      return Math.max(podium, treadHeight?.(p.y) ?? 0)
    },
  }

  const facing = bearing + Math.PI / 2

  return {
    path,
    seat: [...world(x, y), facing, height] satisfies RoomSeat,
    pose(
      time: number,
      civil: number,
      place: ClassroomPlace,
      floor: number,
      action: string | null,
    ) {
      const hour = hourOfDay(civil)
      const recess = lessonRecess(civil, place, floor)

      const meal =
        recess &&
        Number.isFinite(recess.since + recess.until) &&
        recess.since + recess.until > Math.max(14, (2 * path.length) / pace)

      const returning = meal ? recess.until < recess.since : hour < 8

      const seconds = meal
        ? Math.min(recess.until, recess.since)
        : returning
          ? (8 - hour) * 15
          : (hour - lastBell(place, floor)) * 15

      const distance = Math.min(path.length, Math.max(0, seconds * pace))
      const p = route.at(distance)
      const away = !isTeachingDay(civil) || seconds * pace >= path.length
      const walking = distance > 0 && !away
      const teaching = action === 'class'

      return {
        ...p,
        z: route.heightAt(distance),
        h: walking ? p.h + (returning ? Math.PI : 0) : facing,
        hidden: away,
        speed: walking ? pace : 0,
        activity: away
          ? 'offDuty'
          : walking
            ? returning
              ? 'enter'
              : 'leave'
            : teaching
              ? 'teaching'
              : 'lessonPrep',
        swing:
          !walking && teaching ? 0.82 + Math.sin(time * 1.6) * 0.23 : undefined,
        route: walking ? route : null,
        distance,
        returning,
      }
    },
  }
}
