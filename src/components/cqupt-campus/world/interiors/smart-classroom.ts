import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import type {
  DiningSpots,
  PlanPoint,
  RoomPiece,
  RoomSeat,
  ToWorld,
} from '../buildings/room-types'

export function teachingEquipment(piece: RoomPiece, w: number, y: number) {
  const display = piece('teaching-display')

  display.box(-1.14, y + 0.2, 1.04, 2.28, 0.12, 1.31)
  display.box(-1.08, y + 0.32, 1.1, 2.16, 0.025, 1.19, 'g')
  for (const left of [-w / 2 + 0.44, 1.26])
    piece('writing-board').box(left, y + 0.25, 1, w / 2 - 1.7, 0.07, 1.24, 'g')

  const console = piece('lectern-display')

  console.box(-0.24, y + 0.8, 1.1, 0.48, 0.19, 0.05)
  console.box(-0.22, y + 0.82, 1.15, 0.44, 0.08, 0.29, 'g')

  // A sheet lies on the base, under the downward-facing camera head.
  const camera = piece('document-camera')

  camera.box(0.27, y + 0.65, 1.1, 0.35, 0.4, 0.035)
  camera.box(0.55, y + 0.7, 1.135, 0.045, 0.045, 0.39)
  camera.box(0.4, y + 0.7, 1.49, 0.19, 0.09, 0.04)
  camera.box(0.39, y + 0.7, 1.45, 0.08, 0.09, 0.05, 'k')
}

// Seven stations around the perimeter, each with its screen at the end
// of the table. The open centre leads directly to the rear doorway.
export function discussionRoom(
  piece: RoomPiece,
  w: number,
  d: number,
  exits: Map<RoomSeat, PlanPoint[]>,
) {
  const table = new Part(),
    display = new Part()

  const spots: DiningSpots = { dine: [] }

  dining(table, spots, 0, 0, 0, 1.76, 4, 0.85, 0.66)

  display.box(1.05, -0.42, 0, 0.37, 0.84, 0.05)
  display.box(1.21, -0.04, 0.05, 0.07, 0.08, 0.91)
  display.box(1.19, -0.68, 0.96, 0.1, 1.36, 0.82)
  display.box(1.17, -0.63, 1.01, 0.02, 1.26, 0.72, 'g')

  const seats: RoomSeat[] = []

  function station(x: number, y: number, h: number) {
    piece('discussion-tables').put(table, x, y, h)
    piece('group-displays').put(display, x, y, h)

    const point: ToWorld = (dx, dy) => [
      x + dx * Math.cos(h) - dy * Math.sin(h),
      y + dx * Math.sin(h) + dy * Math.cos(h),
    ]

    for (const {
      at: [dx, dy],
      h: heading,
    } of spots.dine) {
      const seat: RoomSeat = [...point(dx, dy), h + heading, 0]
      const back = Math.sign(dy) * 1.23
      const inner = point(-1.68, back)
      // Pass the front group's screen and table before joining the main aisle.
      const cross = Math.max(inner[1], -d / 2 + 3.36)

      exits.set(seat, [
        point(0, dy),
        point(0, back),
        inner,
        [inner[0], cross],
        [Math.sign(inner[0]) * 0.26, cross],
      ])
      seats.push(seat)
    }
  }

  for (const side of [-1, 1])
    for (const row of [-1, 0, 1])
      station(side * (w / 2 - 2), row * (d / 2 - 1.48), side < 0 ? Math.PI : 0)

  station(0, -d / 2 + 1.68, -Math.PI / 2)

  return seats
}
