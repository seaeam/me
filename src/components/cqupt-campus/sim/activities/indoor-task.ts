import type {
  RoomSeat,
  PlanPoint,
  RoomTrip,
} from '../../world/buildings/room-types'
import type { VenueActivity } from '../../data/venues'
import { CampusPath as Path } from '../traffic/campus-path'
import {
  chairFront,
  chairPath,
  chairTime,
  chairWalk,
  indoorPace,
} from './chair-motion'

// Both ends of the trip belong to the same furnished bay. Reverse the same
// route to come back around the furniture and lower onto the assigned chair.
export function deskVisit(seat: RoomSeat, { stops, facing, task }: RoomTrip) {
  const route = Object.assign(chairPath(seat, stops), {
    heightAt: () => seat[3],
  })

  const walk = chairTime + (route.length - chairFront) / indoorPace
  const turnTime = 0.45

  return (state: Pick<VenueActivity, 'phase' | 'action'>, period: number) => {
    if (!state.action) return null

    const from = (state.phase - 0.18) * period - 0.65
    const until = (0.8 - state.phase) * period - 0.65
    const seconds = Math.min(from, until)

    if (seconds <= 0) return null

    const returning = until < from
    const motion = chairWalk(route, seat[2], seconds, returning, indoorPace)
    const delta = facing - motion.h
    const k = Math.min(1, Math.max(0, (seconds - walk) / turnTime))
    const working = k === 1

    return {
      ...route.at(motion.distance),
      ...motion,
      h: motion.h + k * Math.atan2(Math.sin(delta), Math.cos(delta)),
      z: seat[3],
      activity: state.action,
      detail: working
        ? task
        : task === 'returningTray' && !returning
          ? 'carryingTray'
          : 'walkingToStation',
      docking: k,
      station: task,
      route,
      returning,
    }
  }
}

// Stand at each counter long enough to use it. Both the approach and the
// turn are sampled from the clock, so pause and floor switches are reversible.
export function standingVisit(
  points: PlanPoint[],
  headings: number[],
  actions: string[],
  offset = 0,
  z = 0,
) {
  const path = new Path(points, 0.16)

  const route = Object.assign(
    path.length
      ? path
      : {
          length: 0,
          at: () => ({
            x: points[0][0],
            y: points[0][1],
            h: headings[0],
          }),
        },
    { heightAt: () => z },
  )

  const pivot = 0.42
  const travel = route.length / indoorPace
  const leg = 2 * pivot + travel
  const cycle = 17 + 2 * leg

  const blend = (a: number, b: number, k: number) =>
    a + k * Math.atan2(Math.sin(b - a), Math.cos(b - a))

  return {
    standing: true,
    kind: 'student',
    play(time: number) {
      const t = (time + offset) % cycle
      const returning = t >= 7 + leg
      const origin = Number(returning)
      const elapsed = returning ? t - 7 - leg - 10 : t - 7
      const along = Math.max(0, Math.min(travel, elapsed - pivot)) * indoorPace
      const distance = returning ? route.length - along : along
      const p = route.at(distance)
      const walkHeading = p.h + (returning ? Math.PI : 0)

      const h =
        elapsed <= pivot
          ? blend(headings[origin], walkHeading, Math.max(0, elapsed / pivot))
          : blend(
              walkHeading,
              headings[1 - origin],
              Math.max(0, (elapsed - travel - pivot) / pivot),
            )

      return {
        ...p,
        h,
        z,
        route: elapsed > 0 ? route : null,
        distance,
        returning,
        speed: elapsed > pivot && elapsed < pivot + travel ? indoorPace : 0,
        detail: elapsed <= 0 ? actions[origin] : 'walkingToStation',
        activity: elapsed <= 0 ? actions[origin] : 'walking',
      }
    },
  }
}
