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
