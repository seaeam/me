import type { RoomPiece, RoomSeat } from '../buildings/room-types'

// The published exam notices identify the labs. Workstation and aisle
// dimensions are illustrative metres and adapt to the available room width.
export function mediaLab(
  piece: RoomPiece,
  width: number,
  depth: number,
): RoomSeat[] {
  const desks = piece('computer-desks')
  const monitors = piece('computer-displays')
  const inputs = piece('computer-inputs')
  const chairs = piece('computer-chairs')
  const seats: RoomSeat[] = []
  const board = piece('lab-boards')
  const front = -depth / 2

  board.box(-1.55, front + 0.18, 0.98, 3.1, 0.09, 1.12, 'g')

  const instructor = piece('instructor-station')
  const x = -width / 2 + 0.4

  instructor.box(x, front + 0.95, 0.71, 1.42, 0.64, 0.07)
  for (const dx of [0.07, 1.28])
    instructor.box(x + dx, front + 1, 0, 0.075, 0.54, 0.71)

  instructor.box(x + 0.47, front + 1.26, 0.78, 0.28, 0.17, 0.04)
  instructor.box(x + 0.58, front + 1.31, 0.82, 0.065, 0.06, 0.18)
  instructor.box(x + 0.34, front + 1.32, 1, 0.54, 0.07, 0.31, 'k')
  instructor.box(x + 0.355, front + 1.31, 1.014, 0.51, 0.01, 0.28, 'g')
  instructor.box(x + 0.4, front + 1.01, 0.78, 0.42, 0.17, 0.025, 'k')

  const columns = Math.floor((width / 2 - 1.35) / 1.08)
  const bank = columns * 1.08

  for (let y = front + 1.8; y + 1.55 < depth / 2 - 0.42; y += 2.3) {
    for (const side of [-1, 1]) {
      const left = side > 0 ? 0.73 : -0.73 - bank

      desks.box(left, y, 0.69, bank, 0.72, 0.07)
      for (const dx of [0.08, bank - 0.15])
        desks.box(left + dx, y + 0.08, 0, 0.07, 0.62, 0.69)

      for (let n = 0; n < columns; n++) {
        const x = left + (n + 0.5) * 1.08

        monitors.box(x - 0.13, y + 0.14, 0.76, 0.26, 0.19, 0.032)
        monitors.box(x - 0.031, y + 0.2, 0.79, 0.062, 0.065, 0.16)
        monitors.box(x - 0.265, y + 0.18, 0.94, 0.53, 0.065, 0.31, 'k')
        monitors.box(x - 0.25, y + 0.245, 0.958, 0.5, 0.008, 0.275, 'g')
        inputs.box(x - 0.2, y + 0.46, 0.76, 0.4, 0.17, 0.026, 'k')
        inputs.box(x + 0.26, y + 0.48, 0.76, 0.068, 0.11, 0.038)
        chairs.box(x - 0.2, y + 1.02, 0, 0.4, 0.39, 0.39)
        chairs.box(x - 0.225, y + 1.01, 0.39, 0.45, 0.46, 0.065)
        chairs.box(x - 0.21, y + 1.42, 0.455, 0.42, 0.06, 0.41)
        seats.push([x, y + 1.24, -Math.PI / 2, 0, 0.455])
      }
    }
  }

  return seats
}
