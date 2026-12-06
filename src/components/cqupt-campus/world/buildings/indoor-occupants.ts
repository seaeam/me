import { indoorAttendance } from '../../data/campus-population'
import { interiorGesture } from '../../data/interior-activity-names'
import { venueActivity, venueKind, venueOpen } from '../../data/venues'
import {
  chairFront,
  chairPath,
  chairPoint,
  chairTime,
  chairWalk,
  indoorPace,
  sittingDrop,
} from '../../sim/activities/chair-motion'
import { classroomExchange } from '../../sim/activities/classroom-exchange'
import { counterPose, servingWindow } from '../../sim/activities/dining-shift'
import {
  deskActivity,
  occupantRank,
} from '../../sim/activities/occupant-choices'
import { dormEveningDelay } from '../../sim/residence-hours'
import { campusDayType, hourOfDay } from '../../sim/teaching-day'
import type { IndoorPose, RoomBuilding } from './interior-layout-types'
import type { InstalledBed, RoomSeat } from './room-types'
import type { SectionOccupant } from './section-occupant'

function turn(from: number, to: number, progress: number) {
  const delta = to - from

  return from + Math.atan2(Math.sin(delta), Math.cos(delta)) * progress
}

// Keep each resident on the same chair-to-bed route overnight. Reading the
// clock in reverse at dawn also works when the reader skips ahead or pauses.
export function bedsideRoute(
  seat: RoomSeat,
  bed: InstalledBed,
  { bedtime, rise }: { bedtime: number; rise: number },
) {
  const path = chairPath(seat, bed.approach, 0.14)

  Object.assign(path, { heightAt: () => 0 })

  const [fx, fy, mattress] = bed.foot
  const [bx, by] = bed.approach[bed.approach.length - 1]
  const arrivalHeading = path.at(path.length).h
  const facingBed = Math.atan2(fy - by, fx - bx)

  const walk = chairTime + (path.length - chairFront) / 1.12

  const climb = mattress / 0.7,
    settle = 1.4

  return (hour: number, delay = 0) => {
    // Carry the evening walk across midnight. Only reverse the animation
    // once the next wake-up is closer than the previous bedtime.
    const sinceBed = (hour < 12 ? 24 + hour : hour) - bedtime - delay
    const untilRise = (hour < 12 ? rise : 24 + rise) - hour
    const morning = untilRise < sinceBed
    const t = 15 * Math.min(sinceBed, untilRise)

    if (t < 0 || (morning && t === 0)) return null

    const activity = morning ? 'waking' : 'bedtime'
    const reverse = morning ? Math.PI : 0

    if (t < walk) {
      const motion = chairWalk(path, seat[2], t, morning, 1.12)

      return {
        ...path.at(motion.distance),
        ...motion,
        route: path,
        returning: morning,
        z: 0,
        activity,
      }
    }

    const gettingIn = t - walk
    const height = mattress + 0.12

    if (gettingIn < climb)
      return {
        x: bx,
        y: by,
        z: (height * gettingIn) / climb,
        h: turn(arrivalHeading + reverse, facingBed, gettingIn / climb),
        activity,
      }

    const k = Math.min(1, (gettingIn - climb) / settle)

    return {
      x: bx + (fx - bx) * k,
      y: by + (fy - by) * k,
      z: height,
      h: turn(facingBed, bed.h, k),
      tilt: (k * Math.PI) / 2,
      activity: k === 1 ? 'sleeping' : activity,
    }
  }
}

const aislePaths = new WeakMap<RoomSeat, ReturnType<typeof chairPath>>()

function atSeat(
  seat: RoomSeat,
  state: { action: string | null; phase?: number },
  period: number,
) {
  const action = state.action ?? 'closed'
  const phase = state.phase ?? 0
  const moving = ['enter', 'leave', 'break', 'closing'].includes(action)

  if (!moving)
    return {
      x: seat[0],
      y: seat[1],
      h: seat[2],
      z: seat[3] ?? 0,
      seated: true,
      speed: 0,
      activity: action,
    }

  const arriving = action === 'enter' || (action === 'break' && phase > 0.5)

  let path = aislePaths.get(seat)

  if (!path) {
    path = chairPath(seat, [chairPoint(seat, chairFront, seat[5] ?? 0.48)])
    aislePaths.set(seat, path)
  }

  const end = chairTime + (path.length - chairFront) / indoorPace

  const seconds =
    action === 'enter'
      ? end + 0.45 - phase * period
      : action === 'leave'
        ? (phase - 0.8) * period
        : action === 'closing'
          ? phase * 3.75
          : Math.min(phase, 1 - phase) * period

  const motion = chairWalk(
    path,
    seat[2],
    Math.max(0, seconds),
    arriving,
    indoorPace,
  )

  const pivot = Math.min(1, Math.max(0, (seconds - end) / 0.45))

  return {
    ...path.at(motion.distance),
    ...motion,
    seated: seconds <= 0,
    h: motion.h + ((arriving ? -1 : 1) * pivot * Math.PI) / 2,
    z: seat[3] ?? 0,
    activity: action,
    detail:
      action === 'leave'
        ? 'stretchingBySeat'
        : action === 'enter' && seconds > 0
          ? 'returningToSeat'
          : undefined,
  }
}

function servesCounter(
  person: SectionOccupant,
): person is SectionOccupant & { counter: number } {
  return Boolean(person.counter)
}

export function positionOccupant(
  person: SectionOccupant,
  b: RoomBuilding,
  time: number,
  civil: number,
) {
  const floor = person.floor
  const hour = hourOfDay(civil)
  const state = venueActivity(b.place, time, civil, floor)
  const dayType = campusDayType(civil)
  const dayOff = dayType !== 'workday'

  const walk = person.classWalk?.(civil, b.place, floor)

  const studying =
    person.classWalk &&
    state.action !== 'class' &&
    state.action !== 'shortBreak'

  const period = person.roomKind === 'lunch' ? 24 : 32

  const excursion =
    state.open && state.action === person.roomKind
      ? person.excursion?.(state, period)
      : null

  const counter = servesCounter(person)
    ? counterPose(person, state, time, civil, b.place.worldSeed)
    : undefined

  const p: IndoorPose =
    person.instructor?.(time, civil, b.place, floor, state.action) ??
    counter ??
    walk ??
    excursion ??
    person.play?.(time, civil) ??
    person.routine?.(hour, dormEveningDelay(b.place, civil)) ??
    atSeat(
      person.seat,
      studying
        ? { action: 'selfStudy' }
        : person.bed || state.action === 'training'
          ? { action: venueKind(b.place) }
          : state,
      period,
    )

  const hidden =
    (!state.open &&
      p.activity !== 'leave' &&
      counter?.activity !== 'mealPrep') ||
    p.hidden ||
    (person.orderWindow && !servingWindow(hour, person.orderWindow)) ||
    (person.standing && !venueOpen(civil, b.place, floor)) ||
    !indoorAttendance(
      person.roomKind ?? null,
      occupantRank(person, b, civil),
      dayType,
      hour,
    ) ||
    (person.studySeat === false && dayOff) ||
    (person.play && state.action === 'closing') ||
    (state.action === 'sleeping' && !person.bed)

  const speed = p.speed ?? 0
  const group = person.group

  const bend = p.bend ?? Number(Boolean(p.seated))
  const drop = sittingDrop(person.seat[4] ?? person.seatHeight)

  const exchange =
    !hidden && person.lesson
      ? classroomExchange(person.lesson, person, p, state, civil)
      : null

  group.visible = !hidden
  group.position.set(p.x, b.base + (p.altitude ?? p.z ?? 0) - bend * drop, p.y)
  group.rotation.set(0, -(exchange?.h ?? p.h), p.tilt ?? 0)

  const detail =
    exchange?.detail ??
    p.detail ??
    (p.seated ? deskActivity(person, b, state, civil) : undefined)

  const gesture =
    !hidden &&
    !['walkingToStation', 'headingToWashroom', 'backFromWashroom'].includes(
      detail ?? '',
    )
      ? interiorGesture(detail)
      : undefined

  person.drawChalk?.(exchange?.chalk)
  person.turnPage?.(gesture === 'turningPages', time)
  person.moveTray?.(p, state.phase)
  person.animate(time * 5, speed > 0, bend, false, false, drop, gesture, {
    time: exchange?.taskTime ?? p.gestureTime ?? time,
    handHeight: p.handHeight,
  })

  if (p.swing != null) {
    const arm = group.getObjectByName('armR')

    if (arm) arm.rotation.z = p.swing
  }

  return {
    route: p.route ?? null,
    distance: p.distance,
    destination: p.destination,
    returning: p.returning,
    x: p.x,
    y: p.y,
    activity: p.activity,
    detail,
    station: p.station,
    floor,
    h: p.h,
    speed,
    hidden: Boolean(hidden),
    venue: b.place.name,
    score: p.score,
    carrier: p.carrier,
  }
}
