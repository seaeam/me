import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import type {
  DrawFurniture,
  RegisterSeat,
} from '../buildings/interior-layout-types'
import type {
  FurniturePart,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'

export function furnishing(draw: DrawFurniture) {
  const parts = new Map<string, Part>()
  const seats: RoomSeat[] = []
  const tasks: RoomStation[] = []

  const piece = (name: string) => {
    const existing = parts.get(name)

    if (existing) return existing

    const next = new Part()

    parts.set(name, next)

    return next
  }

  const seat = (x: number, y: number, heading: number, deskTask: string) => {
    seats.push([x, y, heading, 0, 0.46])
    tasks.push({ deskTask })
  }

  draw(piece, seat)

  return { parts, seats, tasks, berths: [] }
}

// The cut wall keeps its door open into the passage. The rest of the glazed
// partition is shown as low panels, with mullions showing the full height.
export function partition(
  part: FurniturePart,
  width: number,
  depth: number,
  opening = 0,
) {
  const x = -width / 2
  const y = -depth / 2

  part.box(x, y, 0, width, 0.16, 1.65)
  for (const end of [x, -x - 0.16]) part.box(end, y, 0, 0.16, depth, 1.65)

  for (const [from, to] of [
    [x, opening - 1.05],
    [opening + 1.05, -x],
  ]) {
    part.box(from, -y - 0.16, 0, to - from, 0.16, 0.72)
    for (let upright = from; upright <= to; upright += 2.5)
      part.box(upright, -y - 0.16, 0.72, 0.055, 0.16, 0.83, 'k')

    part.box(from, -y - 0.16, 1.55, to - from, 0.16, 0.055)
  }
}

function chair(part: FurniturePart, x: number, y: number, heading: number) {
  const frame = new Part()

  frame.box(-0.23, -0.24, 0.38, 0.5, 0.48, 0.08, 'g')
  frame.box(-0.25, -0.24, 0.43, 0.075, 0.48, 0.43)
  for (const u of [-0.21, 0.18])
    for (const v of [-0.2, 0.15]) frame.box(u, v, 0, 0.065, 0.065, 0.38)

  part.put(frame, x, y, heading)
}

function table(
  part: FurniturePart,
  x: number,
  y: number,
  w: number,
  d: number,
) {
  part.box(x, y, 0.72, w, d, 0.075)
  for (const u of [x + 0.12, x + w - 0.22])
    part.box(u, y + 0.09, 0, 0.1, d - 0.18, 0.72)
}

export function reception(piece: RoomPiece, seat: RegisterSeat) {
  const counters = piece('reception-windows')
  const queue = piece('queue-belts')

  counters.box(-6, -3.7, 0, 12, 0.72, 1.46)
  for (const x of [-5.85, -2.05, 1.95, 5.75])
    counters.box(x, -1.44, 0.91, 0.12, 0.19, 1.38)

  counters.box(-5.96, -1.57, 2.29, 11.93, 0.61, 0.22, 's')
  for (const x of [-4, 0, 4]) {
    counters.box(x - 1.71, -1.44, 0, 3.42, 0.66, 0.88)
    counters.box(x - 1.78, -1.5, 0.88, 3.56, 0.84, 0.07)
    counters.box(x - 0.29, -1.36, 0.95, 0.58, 0.12, 0.36, 'k')
    counters.box(x - 0.55, -3.73, 1.46, 1.1, 0.13, 0.37, 'g')
    chair(counters, x, -2.22, Math.PI / 2)
    seat(x, -2.22, Math.PI / 2, 'checkingPrintout')
  }

  // Three straight queues face the serving counter. Each has a clear entry
  // from the public hall, and a separate way out at the counter end.
  for (const x of [-5.88, -2, 2, 5.88]) {
    for (const y of [0.64, 3.15]) {
      queue.cylZ(x, y, 0, 0.16, 0.045, 12)
      queue.cylZ(x, y, 0.045, 0.043, 0.84, 8, 'k')
    }

    queue.box(x - 0.018, 0.64, 0.73, 0.036, 2.51, 0.09, 'k')
  }
}

export function waitingLounge(piece: RoomPiece, seat: RegisterSeat) {
  const seating = piece('waiting-lounge')

  for (const y of [-1.18, 1.2]) {
    for (const x of [-4.15, 0.92]) {
      seating.box(x, y, 0.11, 3.23, 0.79, 0.35, 'g')
      seating.box(x, y + 0.67, 0.13, 3.23, 0.15, 0.7)
      for (const edge of [x, x + 3.13])
        seating.box(edge, y, 0.19, 0.1, 0.7, 0.43)

      for (const dx of [0.62, 1.62, 2.62])
        seat(x + dx, y + 0.35, -Math.PI / 2, 'checkingPrintout')
    }
  }
}

export function arrivalDirectory(piece: RoomPiece) {
  const sign = piece('arrival-directory')

  sign.box(-1.67, -0.31, 0, 3.34, 0.62, 0.15)
  for (const x of [-1.36, 1.26]) sign.box(x, -0.13, 0.15, 0.1, 0.2, 0.45)

  sign.box(-1.55, -0.16, 0.59, 3.1, 0.32, 1.53, 's')
  for (const side of [-1, 1]) {
    const y = side < 0 ? -0.187 : 0.16

    sign.box(-1.31, y, 0.8, 1.08, 0.025, 0.96, 'g')
    for (const z of [0.88, 1.16, 1.44, 1.72]) {
      sign.box(0.04, y, z, 0.22, 0.025, 0.14, 'k')
      sign.box(0.43, y, z + 0.04, 0.81, 0.025, 0.055, 'k')
    }
  }
}

export function serviceIsland(piece: RoomPiece) {
  const forms = piece('forms-island')

  table(forms, -2.15, -0.54, 4.3, 1.08)
  for (const x of [-1.65, -0.47, 0.71]) {
    forms.box(x, -0.14, 0.8, 0.5, 0.32, 0.04, 'g')
    forms.box(x, 0.21, 0.8, 0.28, 0.09, 0.08)
  }

  for (const x of [-3.6, 3.0]) {
    forms.box(x, -0.3, 0, 0.68, 0.64, 0.93)
    forms.box(x, -0.29, 0.93, 0.68, 0.15, 0.69, 'g')
    forms.box(x + 0.12, -0.132, 1.1, 0.45, 0.024, 0.38, 'k')
  }
}

export function assemblyHall(piece: RoomPiece, seat: RegisterSeat) {
  const enclosure = piece('conference-walls')
  const dais = piece('conference-dais')
  const screen = piece('conference-screen')
  const tables = piece('meeting-table')
  const seats = piece('conference-seating')

  // Beside the rear cross aisle, the wide double door lines up with the
  // circulation spine. Leave a second opening in the long wall.
  enclosure.box(-13.4, -10.35, 0, 26.8, 0.18, 1.65)
  enclosure.box(13.22, -10.35, 0, 0.18, 20.7, 1.65)
  enclosure.box(-13.4, 10.17, 0, 18.0, 0.18, 1.55)
  enclosure.box(7.0, 10.17, 0, 6.4, 0.18, 1.55)
  enclosure.box(-13.4, -10.35, 0, 0.18, 12.05, 1.65)
  enclosure.box(-13.4, 5.55, 0, 0.18, 4.8, 1.65)
  dais.box(8.65, -8.1, 0, 4.27, 16.2, 0.36, 's')
  dais.box(8.26, -2.7, 0, 0.39, 5.4, 0.18)
  dais.box(10.28, -2.78, 0.36, 1.26, 5.56, 0.79)
  dais.box(9.8, 4.91, 0.36, 1.1, 0.69, 0.95, 'k')
  screen.box(12.35, -4.46, 0.48, 0.22, 8.92, 2.13, 'k')
  screen.box(12.3, -4.32, 0.67, 0.04, 8.64, 1.77, 'w')
  for (const x of [-8.65, -5.85, -3.05, -0.25, 2.55, 5.35]) {
    for (const y of [-7.66, 1.58]) {
      table(tables, x + 0.46, y, 0.54, 6)
      for (let i = 0; i < 5; i++) {
        const v = y + (i + 0.5) * 1.2

        chair(seats, x, v, 0)
        seat(x, v, 0, 'takingNotes')
      }
    }
  }
}

export function liftBank(piece: RoomPiece) {
  const shaft = piece('lift-shafts'),
    doors = piece('lift-doors')

  const cabin = piece('lift-cabins')

  shaft.box(-3.9, -2.3, 0, 7.8, 0.18, 1.15)
  for (const x of [-3.9, -0.09, 3.72]) shaft.box(x, -2.13, 0, 0.18, 4.43, 1.65)

  shaft.box(-3.9, 2.13, 2.26, 7.8, 0.34, 0.22)
  for (const x of [-1.88, 1.88]) {
    cabin.box(x - 1.52, -1.8, 0.04, 3.04, 3.73, 0.1, 's')
    cabin.box(x - 1.52, -1.82, 0.14, 3.04, 0.11, 0.92)
    for (const u of [x - 1.52, x + 1.41]) {
      cabin.box(u, -1.8, 0.15, 0.11, 3.73, 1.17, 'g')
      cabin.box(u - 0.04, -1.38, 0.94, 0.18, 2.76, 0.06)
    }

    doors.box(x - 1.04, 2.3, 0, 2.08, 0.16, 2.26, 'k')
    for (const u of [x - 0.91, x + 0.02])
      doors.box(u, 2.47, 0, 0.89, 0.025, 2.11, 'g')

    doors.box(x - 0.29, 2.47, 2.16, 0.58, 0.025, 0.14, 'w')
    doors.box(x + 1.13, 2.31, 0.92, 0.18, 0.045, 0.31, 'k')
  }
}

export function washrooms(piece: RoomPiece) {
  const walls = piece('washroom-stalls'),
    basins = piece('washroom-basins')

  partition(walls, 11, 5.65, 0.72)
  for (const x of [-4.96, -3.25, -1.54, 0.17]) {
    walls.box(x, -2.6, 0, 0.09, 2.02, 1.76)
    walls.box(x + 0.75, -0.67, 0, 0.79, 0.08, 1.52)
    walls.box(x + 0.59, -2.39, 0.12, 0.57, 0.91, 0.3)
    walls.box(x + 0.59, -2.41, 0.42, 0.57, 0.17, 0.42)
  }

  basins.box(2.12, -2.47, 0.76, 2.93, 0.76, 0.11)
  for (const x of [2.48, 3.77]) {
    basins.box(x, -2.37, 0.87, 0.73, 0.46, 0.045, 'g')
    basins.box(x + 0.28, -2.43, 0.87, 0.07, 0.17, 0.26)
  }

  basins.box(2.1, -2.64, 1.14, 3, 0.1, 0.82, 'g')
}

export function archive(piece: RoomPiece) {
  const shelves = piece('archive-compact-shelves')
  const rails = piece('archive-rails')

  for (const y of [-2.32, 2.32]) rails.box(-8.3, y, 0, 16.6, 0.08, 0.045, 'k')

  for (const x of [-7.64, -5.75, -3.87, -1.98, 1.2, 3.08, 4.96, 6.85]) {
    for (const y of [-2.6, 2.48]) shelves.box(x, y, 0.1, 0.89, 0.12, 1.87)

    for (const z of [0.15, 0.73, 1.31, 1.91]) {
      shelves.box(x, -2.59, z, 0.89, 5.18, 0.08)
      if (z > 1.5) continue

      for (const y of [-2.31, -1.14, 0.03, 1.2]) {
        shelves.box(x + 0.12, y, z + 0.08, 0.65, 0.89, 0.39, 's')
        shelves.box(x + 0.78, y + 0.22, z + 0.22, 0.02, 0.46, 0.11)
      }
    }

    shelves.cylY(x + 0.45, 2.62, 1.03, 0.17, 0.065, 10, 'k')
  }
}

export function documentImaging(piece: RoomPiece) {
  const copy = piece('document-imaging')

  table(copy, -3.8, -0.68, 7.6, 1.36)
  for (const x of [-2.5, 0.2]) {
    copy.box(x, -0.47, 0.8, 1.12, 0.91, 0.19, 'k')
    copy.box(x + 0.08, -0.42, 0.99, 0.95, 0.72, 0.045, 'g')
    copy.box(x + 0.03, -0.46, 1.03, 1.06, 0.11, 0.69)
  }

  for (let i = 0; i < 4; i++)
    copy.box(2.45, -0.4, 0.8 + i * 0.045, 0.82, 0.64, 0.041)
}

export function coordinationRoom(piece: RoomPiece, seat: RegisterSeat) {
  const board = piece('coordination-table'),
    chairs = piece('coordination-chairs')

  for (const y of [-3.05, 2.25]) {
    table(board, -7.4, y, 14.8, 0.8)

    const face = y < 0 ? Math.PI / 2 : -Math.PI / 2

    for (let i = 0; i < 8; i++) {
      const x = -6.25 + i * 1.8,
        cy = y < 0 ? y - 0.63 : y + 1.43

      chair(chairs, x, cy, face)
      seat(x, cy, face, 'takingNotes')
    }
  }

  table(board, 6.55, -2.25, 0.85, 4.5)

  const display = piece('coordination-screen')

  display.box(-8.98, -2.71, 0.4, 0.17, 5.42, 2, 'k')
  display.box(-8.8, -2.57, 0.56, 0.035, 5.14, 1.67, 'w')
}

export function breakout(piece: RoomPiece, seat: RegisterSeat) {
  const sofas = piece('breakout-seating')

  for (const x of [-3.38, 0.87]) {
    for (const y of [-1.7, 0.99]) {
      sofas.box(x, y, 0.12, 2.46, 0.69, 0.34, 's')
      sofas.box(x, y + (y < 0 ? 0 : 0.57), 0.46, 2.46, 0.12, 0.42)
      for (const dx of [0.68, 1.76])
        seat(
          x + dx,
          y + 0.34,
          y < 0 ? Math.PI / 2 : -Math.PI / 2,
          'discussingDiagram',
        )
    }

    table(sofas, x + 0.43, -0.35, 1.6, 0.66)
  }
}

export function equipmentStore(piece: RoomPiece) {
  const store = piece('equipment-store')

  for (const y of [-2.35, 1.75]) {
    for (const x of [-6, -0.5, 5.98]) store.box(x, y, 0, 0.09, 0.98, 1.86)

    for (const z of [0.17, 0.98, 1.78]) {
      store.box(-6, y, z, 12.07, 0.98, 0.09)
      if (z > 1.5) continue

      for (let i = 0; i < 6; i++) {
        const x = -5.72 + i * 1.96

        store.box(x, y + 0.14, z + 0.09, 1.53, 0.68, 0.51, 's')
        store.box(x + 0.15, y + 0.825, z + 0.31, 0.31, 0.02, 0.13)
      }
    }
  }
}

export function diagnosticCounter(piece: RoomPiece) {
  const worktop = piece('diagnostic-worktop')
  const board = piece('diagnostic-patch-wall')

  // A continuous rear services bench links the individual test stations.
  // Panels sit behind it. The aisle to the wheeled racks stays free.
  table(worktop, -10.35, -0.54, 20.7, 1.08)
  for (const x of [-9.75, -3.05, 3.65]) {
    board.box(x, -0.65, 0.8, 5.75, 0.15, 1.32, 'g')
    for (let j = 0; j < 3; j++) {
      board.box(x + 0.27 + j * 1.84, -0.49, 1.13, 1.51, 0.13, 0.67, 'k')
      board.box(x + 0.36 + j * 1.84, -0.35, 1.23, 1.31, 0.04, 0.46, 'w')
    }

    worktop.box(x + 0.67, -0.15, 0.8, 1.04, 0.5, 0.27)
    worktop.box(x + 2.47, -0.19, 0.8, 0.8, 0.61, 0.16, 'k')
    worktop.box(x + 4.28, -0.26, 0.8, 0.79, 0.6, 0.35)
  }
}

export function intakeCounter(piece: RoomPiece) {
  const work = piece('equipment-intake-island')

  work.box(-3.54, -0.52, 0, 7.08, 1.04, 0.73, 's')
  work.box(-3.65, -0.61, 0.73, 7.3, 1.22, 0.08)
  for (const x of [-2.67, 1.58]) {
    work.box(x, -0.37, 0.81, 1.14, 0.74, 0.12, 'k')
    work.box(x + 0.04, -0.33, 0.93, 1.06, 0.66, 0.035)
  }
}

export function planningWall(piece: RoomPiece) {
  const display = piece('project-planning-wall')

  display.box(-6.48, -0.22, 0.13, 12.96, 0.44, 1.93)
  for (const x of [-6, -1.96, 2.08]) {
    display.box(x, 0.22, 0.44, 3.88, 0.04, 1.42, 'g')
    for (let i = 0; i < 4; i++) {
      display.box(
        x + 0.22 + i * 0.82,
        0.27,
        1.39 - (i % 2) * 0.12,
        0.61,
        0.03,
        0.36,
      )
      display.box(
        x + 0.22 + i * 0.82,
        0.27,
        0.81 + (i % 2) * 0.14,
        0.61,
        0.03,
        0.32,
      )
    }
  }
}
