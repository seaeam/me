import type { RoomPiece, RoomSeat, RoomStation } from '../buildings/room-types'
import { teachingEquipment } from './smart-classroom'

export function tieredClassroom(
  piece: RoomPiece,
  w: number,
  d: number,
  smart: boolean,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const x = -w / 2,
    y = -d / 2

  const p = piece('tiered-seating')

  p.box(x + 0.3, y + 0.22, 0, w - 0.6, 0.9, 0.18)
  p.box(-0.65, y + 0.56, 0.18, 1.3, 0.58, 0.92)

  if (smart) teachingEquipment(piece, w, y)
  else p.box(x + 0.9, y + 0.24, 0.85, w - 1.8, 0.08, 1.14, 'g')

  const pitch = 1.55
  const going = 0.3
  const first = y + 1.55 - 0.26

  // After the last row, leave room for the descending treads and threshold.
  const rows = Math.floor((d / 2 - first + going * 2 - 0.1) / (pitch + going)),
    perBank = Math.floor((w / 2 - 1.55) / 0.86)

  for (let row = 0; row < rows; row++) {
    const height = row * 0.15,
      yy = y + 1.55 + row * pitch

    if (height) p.box(x + 0.22, yy - 0.26, 0, w - 0.44, pitch, height)

    for (const side of [-1, 1]) {
      const bank = perBank * 0.86,
        centre = side * (0.75 + bank / 2)

      p.box(centre - bank / 2, yy - 0.09, height + 0.7, bank, 0.34, 0.08)
      for (const leg of [-1, 1])
        p.box(
          centre + leg * (bank / 2 - 0.14),
          yy - 0.09,
          height,
          0.08,
          0.3,
          0.7,
        )

      for (let i = 0; i < perBank; i++) {
        const xx = centre - bank / 2 + (i + 0.5) * 0.86

        p.box(xx - 0.22, yy + 0.55, height, 0.44, 0.44, 0.44)
        p.box(xx - 0.22, yy + 0.94, height + 0.44, 0.44, 0.055, 0.37)
        if ((row + i) % 3 !== 1) {
          piece('course-notes').box(
            xx - 0.16,
            yy - 0.014,
            height + 0.78,
            0.32,
            0.24,
            0.016,
          )
          tasks[seats.length] = { deskTask: 'takingNotes' }
        }

        seats.push([xx, yy + 0.77, -Math.PI / 2, height, 0.44])
      }
    }
  }

  // The last tier steps back down to the corridor through the rear door.
  const rear = first + rows * pitch

  for (let i = 0; i < rows - 2; i++)
    p.box(-0.75, rear + i * going, 0, 1.5, going, (rows - 2 - i) * 0.15)

  const level = (v: number) =>
    0.15 *
    Math.max(
      0,
      v < rear
        ? Math.floor((v - first) / pitch)
        : rows - 2 - Math.floor((v - rear) / going),
    )

  return (v: number) => {
    const before = level(v - 0.08),
      after = level(v + 0.08)

    if (before === after) return before

    const edge =
      v + 0.08 < rear
        ? first + Math.floor((v + 0.08 - first) / pitch) * pitch
        : rear + Math.floor((v + 0.08 - rear) / going) * going

    return before + ((after - before) * (v + 0.08 - edge)) / 0.16
  }
}
