import { counterPose, servingWindow } from './dining-shift'
import { interiorGesture } from './interior-activity-names'
import { deskActivity, occupantRank } from './occupant-choices'
import { classroomExchange } from './classroom-exchange'
import { indoorAttendance } from './campus-population'
import {
  chairFront,
  chairPath,
  chairPoint,
  chairTime,
  indoorPace,
  chairWalk,
  sittingDrop,
} from './chair-motion'
import { hourOfDay, campusDayType } from './teaching-day'
import { venueActivity, venueKind, venueOpen } from './venues'
import { dormEveningDelay } from './residence-hours'

function turn(from, to, progress) {
  const delta = to - from

  return from + Math.atan2(Math.sin(delta), Math.cos(delta)) * progress
}

// Keep each resident on the same chair-to-bed route overnight. Reading the
// clock in reverse at dawn also works when the reader skips ahead or pauses.
export function bedsideRoute(seat, bed, { bedtime, rise }) {
  const path = chairPath(seat, bed.approach, 0.14)

  path.heightAt = () => 0

  const [fx, fy, mattress] = bed.foot
  const [bx, by] = bed.approach.at(-1)
  const arrivalHeading = path.at(path.length).h
  const facingBed = Math.atan2(fy - by, fx - bx)

  const walk = chairTime + (path.length - chairFront) / 1.12

  const climb = mattress / 0.7,
    settle = 1.4

  return (hour, delay = 0) => {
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

const aislePaths = new WeakMap()

function atSeat(seat, state, period) {
  const action = state.action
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

  const arriving =
    action === 'enter' || (action === 'break' && state.phase > 0.5)

  if (!aislePaths.has(seat))
    aislePaths.set(
      seat,
      chairPath(seat, [chairPoint(seat, chairFront, seat[5] ?? 0.48)]),
    )

  const path = aislePaths.get(seat)
  const end = chairTime + (path.length - chairFront) / indoorPace

  const seconds =
    action === 'enter'
      ? end + 0.45 - state.phase * period
      : action === 'leave'
        ? (state.phase - 0.8) * period
        : action === 'closing'
          ? state.phase * 3.75
          : Math.min(state.phase, 1 - state.phase) * period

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

export function positionOccupant(person, b, time, civil) {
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

  const counter =
    person.counter && counterPose(person, state, time, civil, b.place.worldSeed)

  const p =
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
      person.roomKind,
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
      detail,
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

  if (p.swing != null) group.getObjectByName('armR').rotation.z = p.swing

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
