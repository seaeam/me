import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import type { PlanPoint, RoomPiece, RoomSeat } from '../buildings/room-types'

// The 205 meeting photograph shows two facing banks of desks with table
// microphones, observer rows behind them and a screen on the short wall.
export function conferenceRoom(piece: RoomPiece, width: number): RoomSeat[] {
  const tables = piece('conference-desks'),
    chairs = piece('conference-chairs')

  const microphones = piece('conference-microphones'),
    screen = piece('conference-screen')

  const seats: RoomSeat[] = []
  const chair = new Part()

  chair.box(-0.23, -0.21, 0.4, 0.46, 0.44, 0.08, 'k')
  chair.box(-0.23, 0.18, 0.48, 0.46, 0.07, 0.44, 'k')
  for (const x of [-0.21, 0.18]) {
    chair.box(x, -0.2, 0, 0.035, 0.035, 0.42)
    chair.box(x, -0.2, 0, 0.035, 0.45, 0.035)
    chair.box(x, 0.2, 0, 0.035, 0.035, 0.43)
  }

  for (const side of [-1, 1]) {
    for (const offset of [0.81, 2.66]) {
      const observer = offset > 2
      const y = side * offset

      for (let i = -2; i <= 2; i++) {
        if (observer && i === 0) continue

        const x = i * 1.58

        tables.box(x - 0.79, y - 0.31, 0.72, 1.58, 0.62, 0.055)
        for (const end of [-0.7, 0.66])
          tables.box(x + end, y - 0.23, 0, 0.045, 0.46, 0.72)

        tables.box(x - 0.68, y - 0.22 * side, 0.23, 1.36, 0.04, 0.48, 'g')
        for (const shift of [-0.395, 0.395]) {
          const at: PlanPoint = [x + shift, y + 0.83 * side]

          chairs.put(chair, ...at, side === 1 ? 0 : Math.PI)
          seats.push([...at, (-side * Math.PI) / 2, 0, 0.48])
        }

        if (!observer) {
          microphones.box(x - 0.09, y - 0.05, 0.775, 0.18, 0.1, 0.035, 'k')
          microphones.cylZ(x, y, 0.81, 0.014, 0.24, 6, 'k')
          microphones.box(x - 0.026, y - 0.033, 1.05, 0.052, 0.067, 0.06, 'k')
        }
      }
    }
  }

  screen.box(-width / 2 + 0.14, -1.32, 1.07, 0.1, 2.64, 1.51, 'k')
  screen.box(-width / 2 + 0.24, -1.27, 1.12, 0.025, 2.54, 1.41)

  return seats
}
