import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'
import type { RoomPiece, RoomSeat } from '../buildings/room-types'

// Four-kai drawing boards fit on individual easels. Leave a central aisle
// from the rear door, and a cross aisle behind each bank of stools.
export const studioPitch = 1.5

export function drawingStudio(
  piece: RoomPiece,
  width: number,
  depth: number,
): RoomSeat[] {
  const easels = piece('studio-easels')
  const boards = piece('drawing-boards')
  const stools = piece('studio-stools')
  const stand = piece('still-life-table')
  const front = -depth / 2
  const seats: RoomSeat[] = []

  stand.box(-0.82, front + 0.65, 0.65, 1.64, 0.75, 0.07)
  for (const x of [-0.74, 0.65])
    for (const dy of [0.72, 1.22]) stand.box(x, front + dy, 0, 0.09, 0.09, 0.65)

  stand.box(-0.43, front + 0.88, 0.72, 0.3, 0.31, 0.32)
  stand.cylZ(0.29, front + 1.05, 0.72, 0.12, 0.38, 12)

  for (let y = front + 2; y + 1.05 < depth / 2; y += 1.9) {
    for (let col = 1.4; col + 0.55 < width / 2; col += studioPitch) {
      for (const x of [-col, col]) {
        for (const side of [-1, 1])
          beam(
            easels,
            [x + side * 0.28, y + 0.17, 0],
            [x + side * 0.1, y - 0.19, 1.26],
            0.045,
            'k',
          )

        beam(easels, [x, y - 0.48, 0], [x, y - 0.14, 1.08], 0.045, 'k')
        easels.box(x - 0.33, y - 0.1, 0.69, 0.66, 0.11, 0.035)
        boards.extrude(
          [
            [x - 0.3, y, 0.725],
            [x + 0.3, y, 0.725],
            [x + 0.3, y - 0.16, 1.165],
            [x - 0.3, y - 0.16, 1.165],
          ],
          [0, -0.015, 0],
        )

        const seatY = y + 0.5

        stools.cylZ(x, seatY, 0.405, 0.19, 0.045, 12)
        for (const [dx, dy] of [
          [-0.12, 0.08],
          [0.12, 0.08],
          [0, -0.14],
        ])
          stools.box(x + dx - 0.021, seatY + dy - 0.021, 0, 0.042, 0.042, 0.405)

        seats.push([x, seatY, -Math.PI / 2, 0])
      }
    }
  }

  return seats
}
