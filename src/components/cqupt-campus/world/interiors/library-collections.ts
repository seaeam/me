import { openBook } from '../../models/book'
import type { StudyDesk } from '../buildings/interior-layout-types'
import type {
  FurniturePart,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'

// These bays share the library floor's two side aisles. Service counters
// face the aisle; their equipment stays on the staff side of the counter.
export function collectionBay(
  kind: string,
  piece: RoomPiece,
  desk: StudyDesk,
  seats: RoomSeat[],
  tasks: RoomStation[],
  bookcase: (p: FurniturePart, x: number, y: number, length: number) => void,
) {
  const face = -Math.PI / 2

  const seat = (x: number, y: number, task: string) => {
    desk(piece('collection-desks'), x, y)
    seats.push([x, y + 0.8, face, 0, 0.47])
    tasks.push({ deskTask: task })
  }

  if (kind === 'hold-shelves' || kind === 'device-lending') {
    const unit = piece(kind)
    const locker = kind === 'device-lending'
    const left = -1.92

    unit.box(left, -1.88, 0, 3.7, 0.59, 1.62, 'k')
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 5; col++) {
        const x = left + 0.055 + col * 0.73,
          z = 0.09 + row * 0.49

        unit.box(x, -1.282, z, 0.66, 0.037, 0.43, locker ? 'n' : 'g')
        if (locker) {
          unit.box(x + 0.51, -1.24, z + 0.21, 0.076, 0.034, 0.105, 'k')
          unit.box(x + 0.1, -1.24, z + 0.31, 0.19, 0.018, 0.037)
        } else {
          for (let i = 0; i < 3; i++)
            unit.box(
              x + 0.07 + i * 0.14,
              -1.26,
              z + 0.045,
              0.095,
              0.2,
              0.27,
              i % 2 ? 'n' : 'k',
            )
        }
      }

    seat(0.2, 0.14, locker ? 'catalogueSearch' : 'scanningBook')

    const p = piece(locker ? 'loan-reader' : 'book-return')

    p.box(-0.35, -0.12, 0.8, 0.33, 0.22, 0.05, 'k')
    if (!locker) openBook(p, 0.42, 0.25, 0.8)

    return
  }
  if (kind === 'overhead-scanner' || kind === 'map-drawers') {
    const p = piece(kind)

    seat(
      0,
      0.15,
      kind === 'overhead-scanner' ? 'readingDatabase' : 'takingNotes',
    )
    if (kind === 'overhead-scanner') {
      p.box(-1.54, -1.81, 0, 3.08, 0.88, 0.86)
      p.box(-0.77, -1.67, 0.86, 1.54, 0.58, 0.1, 'k')
      openBook(p, 0, -1.29, 0.96)
      p.box(-0.045, -1.73, 0.86, 0.09, 0.1, 0.89)
      p.box(-0.12, -1.72, 1.69, 0.24, 0.58, 0.095, 'k')
      for (const x of [-1.18, 1.1]) {
        p.box(x, -1.76, 0.86, 0.08, 0.1, 0.58)
        p.box(x - 0.13, -1.8, 1.41, 0.34, 0.37, 0.085)
      }
    } else {
      p.box(-1.72, -1.93, 0.06, 3.44, 0.94, 1.08)
      for (let i = 0; i < 6; i++) {
        p.box(-1.66, -1.02, 0.14 + i * 0.15, 3.32, 0.06, 0.11, 'g')
        for (const x of [-0.9, 0.68])
          p.box(x, -0.96, 0.18 + i * 0.15, 0.22, 0.06, 0.035, 'k')
      }

      p.box(-1.42, -1.8, 1.14, 2.84, 0.67, 0.014)
      for (const x of [-1.48, 1.34]) p.cylY(x, -1.83, 1.215, 0.073, 0.76, 8)
    }

    return
  }
  if (kind === 'parallel-stacks') {
    const p = piece(kind)

    for (const y of [-1.92, 0.53]) bookcase(p, -1.84, y, 3.68)

    return
  }
  if (kind === 'media-review') {
    const p = piece(kind)

    p.box(-1.82, -1.86, 0, 3.64, 0.12, 1.97)
    p.box(-1.5, -1.72, 0.78, 3, 0.07, 1.13, 'k')
    p.box(-1.44, -1.64, 0.84, 2.88, 0.025, 1.01, 'g')
    for (const x of [-1.08, 1.08]) seat(x, 0.32, 'readingDatabase')

    for (const x of [-1.67, 1.58]) p.box(x, -1.62, 0.93, 0.1, 0.16, 0.65, 'k')

    return
  }

  const digital = kind === 'quiet-monitors'
  const p = piece(kind)

  for (const x of [-1.06, 1.06]) {
    seat(x, 0.24, digital ? 'readingDatabase' : 'takingNotes')
    for (const side of [-0.74, 0.69])
      p.box(x + side, -0.27, 0.8, 0.048, 0.83, 0.52)

    p.box(x - 0.73, -0.29, 0.8, 1.46, 0.05, 0.55)
    if (digital) {
      p.box(x - 0.28, -0.1, 0.81, 0.56, 0.32, 0.025, 'k')
      p.box(x - 0.32, -0.14, 0.83, 0.64, 0.053, 0.43, 'k')
      p.box(x - 0.29, -0.082, 0.86, 0.58, 0.012, 0.36, 'g')
      p.box(x + 0.45, -0.13, 0.8, 0.17, 0.1, 0.035)
    } else {
      openBook(p, x, 0.37, 0.8)
      p.box(x - 0.5, -0.19, 0.8, 0.045, 0.045, 0.4)
      p.box(x - 0.53, -0.21, 1.19, 0.48, 0.13, 0.045, 'k')
    }
  }
}
