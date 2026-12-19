import type {
  FurniturePart,
  MovingProp,
  PropLayer,
  RoomSeat,
  RoomTrip,
} from '../world/buildings/room-types'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'

export function mealTray(p: FurniturePart, x: number, y: number, z: number) {
  p.box(x - 0.245, y - 0.135, z, 0.49, 0.27, 0.021, 'g')
  p.cylZ(x - 0.06, y, z + 0.021, 0.113, 0.06, 10)
  p.cylZ(x - 0.06, y, z + 0.081, 0.088, 0.006, 10, 'g')
}

interface TrayPose {
  hidden?: boolean
  x: number
  y: number
  h: number
  station?: string
  returning?: boolean
  docking?: number
  bend?: number
}

type TrayPosition = [x: number, y: number, heading: number, height: number]

let model: MovingProp | undefined

function trayModel(): MovingProp {
  const part = new Part()

  mealTray(part, 0, 0, 0)

  return part.build('returning-tray')
}

export function returnTray(
  layer: PropLayer,
  seat: RoomSeat,
  trip: RoomTrip,
  base: number,
) {
  model ??= trayModel()

  const tray = model.clone()

  layer.add(tray)

  const [x, y, h] = seat
  const [sx, sy] = trip.stops[trip.stops.length - 1]
  const face = trip.facing

  const home: TrayPosition = [
    x + 0.73 * Math.cos(h),
    y + 0.73 * Math.sin(h),
    h,
    0.76,
  ]

  const rack: TrayPosition = [
    sx + 0.68 * Math.cos(face),
    sy + 0.68 * Math.sin(face),
    face,
    0.925,
  ]

  function place(a: TrayPosition, b: TrayPosition, k: number) {
    const blend = (i: number) => a[i] + k * (b[i] - a[i])

    tray.position.set(blend(0), base + blend(3), blend(1))

    const diff = b[2] - a[2]

    tray.rotation.y =
      Math.PI / 2 - a[2] - k * Math.atan2(Math.sin(diff), Math.cos(diff))
  }

  place(home, home, 0)

  return (pose: TrayPose, phase: number) => {
    tray.visible = !pose.hidden
    if (pose.station !== 'returningTray' || pose.returning) {
      const rest = pose.returning || phase > 0.5 ? rack : home

      place(rest, rest, 0)

      return
    }

    const grip: TrayPosition = [
      pose.x + 0.42 * Math.cos(pose.h),
      pose.y + 0.42 * Math.sin(pose.h),
      pose.h,
      1.02,
    ]

    if (pose.docking) place(grip, rack, pose.docking)
    else place(home, grip, 1 - (pose.bend ?? 0))
  }
}

export type Dish = 'rice' | 'soup' | 'noodles' | 'dumplings'

const menus = new Map<Dish, ReturnType<Part['build']>>()

function serving(dish: Dish) {
  const cached = menus.get(dish)

  if (cached) return cached

  const tray = new Part()

  tray.box(-0.225, -0.128, 0, 0.45, 0.256, 0.018, 'g')

  const bowl = dish === 'noodles' || dish === 'soup'
  const top = bowl ? 0.109 : 0.057

  tray.cylZ(-0.066, 0, 0.018, 0.113, top - 0.018, 14)
  if (dish === 'rice') {
    tray.cylZ(-0.066, 0, top, 0.092, 0.038, 12)
    for (const i of [-1, 0, 1])
      tray.box(0.095, 0.056 * i - 0.02, 0.034, 0.088, 0.045, 0.041, 'k')
  } else if (dish === 'dumplings') {
    for (const i of [-1, 0, 1])
      for (const j of [-1, 1])
        tray.cylZ(-0.066 + 0.055 * i, 0.035 * j, top, 0.026, 0.034, 7, 'g')
  } else {
    tray.cylZ(-0.066, 0, top, 0.101, 0.008, 14, 'g')
    if (dish === 'noodles') {
      for (let i = -3; i <= 3; i++)
        tray.box(-0.128, i * 0.018, top + 0.008, 0.125, 0.008, 0.008)
    } else
      for (const sign of [-1, 1])
        tray.cylZ(-0.066, 0.04 * sign, top + 0.008, 0.021, 0.015, 7)
  }

  tray.cylZ(0.136, 0, 0.018, 0.067, 0.019, 10)

  const model = tray.build('meal-' + dish)

  menus.set(dish, model)

  return model
}

// Empty seats have no food. The same dish stays on the table between bites.
export function tableMeal(
  layer: import('three').Group,
  seat: RoomSeat,
  base: number,
  settings?: { height?: number; reach?: number },
) {
  const [x, y, h, z] = seat
  const reach = settings?.reach ?? 0.71
  let current: ReturnType<Part['build']> | undefined
  let last: Dish | undefined

  return (dish?: Dish) => {
    if (!dish) {
      if (current) current.visible = false

      return
    }
    if (!current || last !== dish) {
      if (current) layer.remove(current)

      current = serving(dish).clone()
      current.position.set(
        x + reach * Math.cos(h),
        base + z + (settings?.height ?? 0.76),
        y + reach * Math.sin(h),
      )
      current.rotation.y = Math.PI / 2 - h
      layer.add(current)
      last = dish
    }

    current.visible = true
  }
}
