import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import type { Group } from 'three'
import { dailySample } from '../../kernel/daily-variation'
import type { Bounds } from '../../kernel/footprint'
import { mealTray } from '../../models/meal-tray'
import {
  chairFront,
  chairPath,
  chairTime,
  chairWalk,
  indoorPace,
} from '../../sim/activities/chair-motion'
import { CampusPath as Path } from '../../sim/traffic/campus-path'
import type {
  AddRoom,
  CounterPlacement,
  Fits,
  RoomLayout,
} from '../buildings/interior-layout-types'
import type {
  DiningSpots,
  PlanPoint,
  RoomRectangle,
  RoomSeat,
  RoomStation,
  ToWorld,
} from '../buildings/room-types'
import { diningChairOffset } from '../buildings/visit-room'
import {
  bakeryIsland,
  cafeSeating,
  marketFront,
  marketSeating,
  pavingSegment,
  stallAwning,
} from './market-seating'

const stallKinds = ['hot-food-stall', 'chilled-stall', 'drink-stall']
const staffActions = ['servingHotDish', 'boxingColdDish', 'pouringDrink']
const tableY = 2.85

function foodCustomer(
  point: ToWorld,
  angle: number,
  localSeat: DiningSpots['dine'][number],
  id: string,
  worldSeed?: string,
) {
  const order = point(-1.24, -1.49)
  const pickup = point(1.18, -1.49)
  const face = angle - Math.PI / 2

  const seat: RoomSeat = [
    ...point(...localSeat.at),
    angle + localSeat.h,
    0,
    0.45,
  ]

  const aisle = point(2.24, localSeat.at[1] + chairFront)
  const corner = point(2.24, -0.61)
  const collect = new Path([order, pickup])
  const leaveSeat = chairPath(seat, [aisle, corner, point(-1.24, -0.61), order])
  const takeSeat = chairPath(seat, [aisle, corner, pickup], 0.23)

  for (const path of [collect, leaveSeat, takeSeat])
    Object.assign(path, { heightAt: () => 0 })

  const walkTime = (path: Path) =>
    chairTime + (path.length - chairFront) / indoorPace

  const fromPickup = walkTime(takeSeat)
  const toOrder = walkTime(leaveSeat)
  const cross = collect.length / indoorPace
  const cycle = 5 + cross + 3 + fromPickup + 9 + toOrder

  function settle(
    path: Path,
    seconds: number,
    returning: boolean,
    detail: string,
  ) {
    const motion = chairWalk(path, seat[2], seconds, returning, indoorPace)
    const remaining = path.length - motion.distance
    const delta = face - motion.h
    const blend = Math.max(0, 1 - remaining / 0.72)

    return {
      ...path.at(motion.distance),
      ...motion,
      h: motion.h + blend * Math.atan2(Math.sin(delta), Math.cos(delta)),
      z: 0,
      detail,
      activity: 'lunch',
      route: path,
      returning,
    }
  }

  const stationary = (p: PlanPoint | RoomSeat, h: number, detail: string) => ({
    x: p[0],
    y: p[1],
    z: 0,
    h,
    speed: 0,
    detail,
    activity: 'lunch',
  })

  return {
    standing: true,
    kind: 'student',
    roomKind: 'lunch',
    seatRank: 0.19,
    play(time: number, civil: number) {
      const date = Math.floor(civil / 24)

      let t =
        (time + cycle * dailySample(date, id, 'food-order', worldSeed)) % cycle

      if (t < 5) return stationary(order, face, 'orderingAtStall')

      t -= 5
      if (t < cross) {
        const distance = t * indoorPace
        const p = collect.at(distance)
        const blend = Math.min(1, t / 0.3, (cross - t) / 0.3)

        return {
          ...p,
          h:
            face +
            blend * Math.atan2(Math.sin(p.h - face), Math.cos(p.h - face)),
          route: collect,
          distance,
          speed: indoorPace,
          detail: 'walkingToStation',
          activity: 'lunch',
        }
      }

      t -= cross
      if (t < 3)
        return { ...stationary(pickup, face, 'collectingMeal'), tray: 'pickup' }

      t -= 3
      if (t < fromPickup)
        return {
          ...settle(takeSeat, fromPickup - t, true, 'bringingMeal'),
          tray: 'carried',
          atShelf: Math.max(0, 1 - t / 0.45),
        }

      t -= fromPickup
      if (t < 9)
        return {
          ...stationary(seat, seat[2], 'eatingMeal'),
          seated: true,
          tray: 'table',
        }

      return settle(leaveSeat, t - 9, false, 'walkingToStation')
    },
    trayModel(layer: Group, base: number, customer: Group) {
      const part = new Part()

      mealTray(part, 0, 0, 0)

      const tray = part.build('pickup-tray')

      layer.add(tray)

      return (p: TrayPose) => {
        tray.visible = customer.visible && Boolean(p.tray)
        if (!p.tray) return

        const atTable = p.tray === 'table' ? 1 : (p.bend ?? 0)
        const atShelf = p.tray === 'pickup' ? 1 : (p.atShelf ?? 0)
        const offset = 0.4 + 0.34 * atTable + 0.27 * atShelf
        const z = 1.02 - 0.26 * atTable - 0.05 * atShelf

        tray.position.set(
          p.x + Math.cos(p.h) * offset,
          base + z,
          p.y + Math.sin(p.h) * offset,
        )
        tray.rotation.y = Math.PI / 2 - p.h
      }
    },
  }
}

interface TrayPose {
  x: number
  y: number
  h: number
  tray?: string
  atShelf?: number
  bend?: number
}

function stall(kind: string, hasCustomer: boolean): RoomLayout {
  const parts = new Map<string, Part>()

  const piece = (name: string) => {
    const existing = parts.get(name)

    if (existing) return existing

    const next = new Part()

    parts.set(name, next)

    return next
  }

  const counter = piece('serving-counter')
  const equipment = piece(kind)
  const back = -4.05

  counter.box(-2.53, -2.85, 0, 5.06, 0.79, 0.94)
  equipment.box(-2.48, back - 0.21, 0, 4.96, 0.55, 0.9)
  if (kind === 'hot-food-stall') {
    for (const x of [-0.68, 0.16, 1]) {
      equipment.cylZ(x, back + 0.05, 0.9, 0.23, 0.21, 12, 'k')
      equipment.cylZ(x, back + 0.05, 1.11, 0.2, 0.025, 12)
    }

    equipment.box(-1.15, back - 0.22, 1.72, 2.6, 0.71, 0.28, 'k')
    equipment.box(-0.17, back - 0.1, 2, 0.66, 0.48, 0.37)
  } else if (kind === 'chilled-stall') {
    equipment.box(-1.8, back - 0.15, 0.9, 3.62, 0.47, 0.59, 'g')
    for (const x of [-1.69, -0.84, 0.01, 0.86])
      equipment.box(x, back - 0.09, 0.96, 0.73, 0.33, 0.085)
  } else {
    for (const x of [-1.03, -0.33, 0.37]) {
      equipment.box(x - 0.21, back - 0.1, 0.9, 0.42, 0.38, 0.15, 'k')
      equipment.cylZ(x, back + 0.07, 1.05, 0.19, 0.45, 12, 'g')
      equipment.cylZ(x, back + 0.07, 1.5, 0.2, 0.045, 12)
    }

    for (const x of [1.01, 1.25])
      equipment.cylZ(x, back + 0.07, 0.9, 0.087, 0.25, 10)
  }

  // Each menu belongs to its stall. Pillars and dishes are behind the serving edge.
  for (const x of [-2.47, 2.4])
    equipment.box(x, back - 0.19, 0.9, 0.075, 0.075, 1.29)

  equipment.box(-2.48, back - 0.2, 2.1, 4.97, 0.16, 0.34, 'g')
  equipment.box(-1.42, -2.4, 0.94, 0.36, 0.17, 0.24, 'k')

  const pickup = piece('pickup-shelves')

  pickup.box(0.64, -2.48, 0.94, 1.16, 0.41, 0.03)
  if (!hasCustomer) mealTray(pickup, 1.18, -2.25, 0.97)

  stallAwning(piece, kind)
  marketFront(piece, kind)

  const tables = piece('dining-tables')
  const spots: DiningSpots = { dine: [] }

  dining(tables, spots, 0, tableY, 0, 3.37, 6, diningChairOffset)

  const sharing = piece('communal-tables')

  for (const dx of [-0.66, 0.66]) {
    sharing.box(dx - 0.14, tableY - 0.08, 0.76, 0.28, 0.16, 0.13)
    sharing.cylZ(dx + 0.23, tableY, 0.76, 0.07, 0.155, 8, 'k')
  }

  const reservedSeat = hasCustomer ? spots.dine[2] : undefined
  const seats: RoomSeat[] = []
  const tasks: RoomStation[] = []

  for (const spot of spots.dine) {
    if (spot === reservedSeat) continue

    mealTray(
      tables,
      spot.at[0],
      tableY + Math.sign(spot.at[1] - tableY) * 0.29,
      0.76,
    )
    seats.push([...spot.at, spot.h, 0])
    tasks.push({ deskTask: 'eatingMeal' })
  }

  return {
    parts,
    seats,
    tasks,
    berths: [],
    tableLight: { kind: 'counter', y: -2.46, length: 4.9 },
    customer: reservedSeat
      ? (point, angle, id, worldSeed) =>
          foodCustomer(point, angle, reservedSeat, id, worldSeed)
      : undefined,
  }
}

// Search inward from opposite elevations separately. This also fits the short
// wing of the L-shaped footprint without putting a stall outside the building.
export function placeFoodStreet(
  bounds: Bounds,
  fits: Fits,
  add: AddRoom,
  toWorld: ToWorld,
  angle: number,
  reserved: RoomRectangle[],
  counters: CounterPlacement[],
) {
  const span = bounds.maxX - bounds.minX
  const depth = bounds.maxY - bounds.minY
  const offsets: PlanPoint[] = []

  for (let dx = -9; dx <= 9; dx++)
    for (let dy = -9; dy <= 9; dy++) offsets.push([dx * 1.2, dy * 1.2])

  offsets.sort((a, b) => Math.hypot(...a) - Math.hypot(...b))

  function near(u: number, v: number, w: number, d: number) {
    for (const [dx, dy] of offsets) {
      const x = bounds.minX + span * u + dx
      const y = bounds.minY + depth * v + dy

      if (fits(x, y, w, d, 1.1)) return { x, y, w, d }
    }
  }

  // The broad main aisle separates the clustered market frontage from the
  // dining terraces; portal and stair reserves can interrupt its inlay.
  const mid = bounds.minY + depth * 0.5
  const segment = pavingSegment(3)

  if (depth > 32)
    for (let x = bounds.minX + 1.55; x < bounds.maxX - 1.5; x += 3) {
      if (!fits(x, mid, 3, 4.05)) continue

      add(segment, x, mid)
      reserved.push({ x, y: mid, w: 2.7, d: 4.05 })
    }

  const kiosks = [
    [0.24, 0.14, 1, 0],
    [0.58, 0.15, 1, 1],
    [0.76, 0.68, -1, 2],
    [0.39, 0.16, 1, 1],
    [0.76, 0.26, 1, 0],
    [0.25, 0.83, -1, 0],
    [0.61, 0.79, -1, 1],
  ]

  const limit = span * depth < 1000 ? 5 : kiosks.length

  for (const [u, v, sign, variant] of kiosks.slice(0, limit)) {
    // The drink canopy overhangs the rear of its preparation bar.
    const bay = near(u, v, 5.7, variant === 2 ? 10.5 : 9.15)

    if (!bay) continue

    const { x, y } = bay

    add(stall(stallKinds[variant], counters.length < 3), x, y, sign)
    counters.push({
      seat: [...toWorld(x, y - sign * 3.39), angle + (sign * Math.PI) / 2, 0],
      specialty: staffActions[variant],
    })
    reserved.push(bay)
  }

  // Two staggered groups of high-backed booths and a longer communal dining
  // terrace have distinct footprints at the full-floor zoom.
  for (const [u, v, type] of [
    [0.34, 0.68, 'market-booths'],
    [0.53, 0.34, 'long-table-court'],
    [0.83, 0.85, 'market-booths'],
  ] as const) {
    const bay = near(u, v, 12.5, 9.55)

    if (!bay) continue

    add(marketSeating(type), bay.x, bay.y)
    reserved.push(bay)
  }

  if (span < 52 || depth < 35) return

  // Keep the centreline open, with a shop at the end of the street and small
  // two-person tables in the gaps between the larger dining terraces.
  const bakery = near(0.89, 0.16, 12.2, 8.7) ?? near(0.13, 0.72, 12.2, 8.7)

  if (bakery) {
    add(bakeryIsland(), bakery.x, bakery.y)
    reserved.push(bakery)
    counters.push({
      seat: [...toWorld(bakery.x, bakery.y + 0.74), angle + Math.PI / 2, 0],
      takeaway: true,
    })
  }

  for (const [u, v] of [
    [0.57, 0.65],
    [0.79, 0.38],
  ]) {
    const bay = near(u, v, 10.7, 6.8)

    if (!bay) continue

    add(cafeSeating(false), bay.x, bay.y)
    reserved.push(bay)
  }

  // The window counter follows the wall within a shallow strip; if that
  // stretch already contains a kiosk or a stair, look along the same wall.
  for (const [u, side] of [
    [0.69, 1],
    [0.44, -1],
  ]) {
    const edge = side === 1 ? bounds.minY : bounds.maxY
    let bay

    for (const inset of [2.35, 2.85, 3.2]) {
      for (const delta of [0, -3, 3, -6, 6, -9, 9, -12, 12, -15, 15]) {
        const x = bounds.minX + span * u + delta,
          y = edge + side * inset

        if (!fits(x, y, 13.7, 4.15, 0.8)) continue

        bay = { x, y, w: 13.7, d: 4.15 }
        break
      }

      if (bay) break
    }

    if (!bay) continue

    add(cafeSeating(true), bay.x, bay.y, side)
    reserved.push(bay)
  }
}
