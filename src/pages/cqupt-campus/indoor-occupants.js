import { indoorAttendance } from './campus-population'
import {
  chairFront,
  chairPath,
  chairPoint,
  chairTime,
  chairTransfer,
  chairWalk,
  sittingDrop,
} from './chair-motion'
import { hourOfDay, campusDayType } from './teaching-day'
import { venueActivity, venueKind } from './venues'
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

function atSeat(seat, state) {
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

  const offset =
    action === 'enter'
      ? 1 - state.phase / 0.18
      : action === 'leave'
        ? (state.phase - 0.8) / 0.2
        : action === 'break'
          ? 0.5 - 0.5 * Math.cos(state.phase * 2 * Math.PI)
          : action === 'closing'
            ? state.phase
            : 0

  const arriving =
    action === 'enter' || (action === 'break' && state.phase > 0.5)

  const aisle = seat[5] ?? 0.48
  const pace = 0.6
  const atAisle = chairTime + aisle / pace
  const seconds = Math.max(0, offset) * (atAisle + 0.4)
  const side = Math.min(aisle, Math.max(0, seconds - chairTime) * pace)
  const turn = Math.min(1, Math.max(0, (seconds - atAisle) / 0.4))
  const heading = seat[2] + ((arriving ? -1 : 1) * (1 + turn) * Math.PI) / 2
  const transfer = chairTransfer(seconds, seat[2], heading)
  const [x, y] = chairPoint(seat, transfer.distance, side)

  return {
    x,
    y,
    h: transfer.h,
    bend: transfer.bend,
    z: seat[3] ?? 0,
    seated: false,
    speed: side > 0 && side < aisle ? pace : 0,
    activity: action,
  }
}

function atCounter({ seat, counter }, state, hour, time) {
  const [x, y, h] = seat

  const peak =
    hour < 9 || (hour >= 11 && hour < 13.5) || (hour >= 17 && hour < 19.5)

  let activity = state.action

  if (activity === 'closing') activity = 'cleaningCounter'
  else if (state.open)
    activity = peak || counter === 1 ? 'servingMeal' : 'mealPrep'

  return { x, y, h, activity, swing: 0.55 + 0.22 * Math.sin(time * 2) }
}

export function positionOccupant(person, b, time, civil) {
  const hour = hourOfDay(civil)
  const state = venueActivity(b.place, time, civil, person.floor)
  const dayType = campusDayType(civil)
  const dayOff = dayType !== 'workday'

  const walk = person.classWalk?.(civil, b.place, person.floor)

  const studying =
    person.classWalk &&
    state.action !== 'class' &&
    state.action !== 'shortBreak'

  const counter = person.counter && atCounter(person, state, hour, time)

  const p =
    person.instructor?.(time, civil, b.place, person.floor, state.action) ??
    counter ??
    walk ??
    person.play?.(time, civil) ??
    person.routine?.(hour, dormEveningDelay(b.place, civil)) ??
    atSeat(
      person.seat,
      studying
        ? { action: 'selfStudy' }
        : person.bed || state.action === 'training'
          ? { action: venueKind(b.place) }
          : state,
    )

  const speed = p.speed ?? 0

  const hidden =
    (!state.open &&
      p.activity !== 'leave' &&
      counter?.activity !== 'mealPrep') ||
    p.hidden ||
    !indoorAttendance(person.roomKind, person.seatRank, dayType, hour) ||
    (person.studySeat === false && dayOff) ||
    (person.play && state.action === 'closing') ||
    (state.action === 'sleeping' && !person.bed)

  const group = person.group

  const bend = p.bend ?? Number(Boolean(p.seated))
  const drop = sittingDrop(person.seat[4] ?? person.seatHeight)

  group.visible = !hidden
  group.position.set(p.x, b.base + (p.altitude ?? p.z ?? 0) - bend * drop, p.y)
  group.rotation.set(0, -p.h, p.tilt ?? 0)
  person.animate(time * 5, speed > 0, bend, false, false, drop)

  if (p.swing != null) group.getObjectByName('armR').rotation.z = p.swing

  return {
    route: p.route ?? null,
    distance: p.distance,
    destination: p.destination,
    returning: p.returning,
    x: p.x,
    y: p.y,
    activity: p.activity,
    speed,
    hidden,
    venue: b.place.name,
    score: p.score,
    carrier: p.carrier,
  }
}
