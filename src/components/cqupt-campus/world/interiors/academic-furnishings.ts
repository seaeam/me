import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import { openBook } from '../../models/book'
import type {
  DiningSpots,
  FurniturePart,
  FurnitureTone,
  PlanPoint,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'

export function table(
  p: FurniturePart,
  x: number,
  y: number,
  w: number,
  d: number,
  height = 0.76,
) {
  p.box(x - w / 2, y - d / 2, height - 0.065, w, d, 0.065)
  for (const u of [-1, 1])
    for (const v of [-1, 1])
      p.box(
        x + u * (w / 2 - 0.12),
        y + v * (d / 2 - 0.12),
        0,
        0.065,
        0.065,
        height - 0.065,
      )
}

export function board(
  p: FurniturePart,
  x: number,
  y: number,
  width: number,
  tone: FurnitureTone = 'g',
) {
  for (const u of [-0.4, 0.4]) {
    p.box(x + u * width, y - 0.26, 0, 0.08, 0.52, 0.08)
    p.box(x + u * width, y, 0.08, 0.065, 0.065, 1.26)
  }

  p.box(x - width / 2, y, 0.88, width, 0.085, 1.04, tone)
  p.box(x - width / 2, y + 0.085, 0.86, width, 0.1, 0.055)
}

export function bookcase(
  p: FurniturePart,
  x: number,
  y: number,
  w: number,
  file = false,
) {
  for (const edge of [x, x + w - 0.065]) p.box(edge, y, 0, 0.065, 0.46, 1.57)

  for (const z of [0.08, 0.55, 1.02, 1.49]) {
    p.box(x, y, z, w, 0.46, 0.055)
    if (z > 1.1) continue

    for (let u = 0.16; u < w - 0.27; u += file ? 0.38 : 0.19) {
      p.box(
        x + u,
        y + 0.04,
        z + 0.055,
        file ? 0.32 : 0.13,
        0.34,
        file ? 0.31 : 0.27 + 0.06 * Math.cos(3 * u),
        file ? 'g' : 'n',
      )
      if (file) p.box(x + u + 0.09, y + 0.38, z + 0.21, 0.14, 0.012, 0.045)
    }
  }
}

export function rack(p: FurniturePart, x: number, y: number, network: boolean) {
  p.box(x, y, 0, 0.78, 0.71, 1.7)
  for (let z = 0.18; z < 1.6; z += network ? 0.19 : 0.45) {
    p.box(x + 0.06, y + 0.71, z, 0.66, 0.025, network ? 0.13 : 0.39, 'g')
    for (const u of network ? [0.13, 0.24, 0.35, 0.46, 0.57] : [0.57])
      p.box(x + u, y + 0.735, z + 0.05, 0.058, 0.02, 0.052, 'k')
  }
}

export function screen(
  p: FurniturePart,
  x: number,
  y: number,
  z: number,
  w: number,
) {
  p.box(x - 0.21, y - 0.13, z, 0.42, 0.26, 0.06)
  p.box(x - 0.04, y - 0.04, z + 0.06, 0.08, 0.08, 0.26)
  p.box(x - w / 2, y, z + 0.26, w, 0.09, w * 0.56, 'k')
  p.box(
    x - w / 2 + 0.03,
    y + 0.09,
    z + 0.29,
    w - 0.06,
    0.02,
    w * 0.56 - 0.06,
    'g',
  )
}

// These are illustrative study, preparation and research bays. Only the named
// rooms in campus.geojson and the published teaching equipment have room-level sources.
export function academicFittings(kind: string): [string, Part][] {
  const p = new Part()

  switch (kind) {
    case 'timetable-displays':
      for (const x of [-1.45, 0.96]) {
        table(p, x, -1.28, 2.24, 0.59)
        screen(p, x, -1.4, 0.76, 1.73)
      }

      break
    case 'quiet-desks':
      for (const x of [-1.85, -0.55, 0.75, 2.05]) {
        table(p, x, -0.88, 1.3, 0.84)
        p.box(x - 0.65, -1.28, 0.76, 0.06, 0.84, 0.39)
        p.box(x - 0.65, -1.3, 0.76, 1.3, 0.06, 0.34)
        p.box(x - 0.21, -0.05, 0, 0.42, 0.42, 0.45)
        openBook(p, x, -0.79, 0.76)
      }

      break
    case 'course-reserves':
    case 'project-files':
      bookcase(p, -2.7, -1.65, 2.55, kind === 'project-files')
      bookcase(p, 0.2, -1.65, 2.5, kind === 'project-files')
      table(p, -1.45, 0.38, 1.9, 0.78)
      openBook(p, -1.43, 0.38, 0.76)
      break
    case 'peer-tables':
      for (const x of [-1.58, 1.58]) {
        dining(p, { dine: [] }, x, -0.54, 0, 2.26, 4, 0.8)
        openBook(p, x, -0.52, 0.76)
      }

      break
    case 'pinup-walls':
    case 'writing-stations':
    case 'presentation-boards':
      for (const x of [-1.5, 1.35]) {
        board(p, x, -1.4, 2.53, kind === 'pinup-walls' ? 'n' : 'g')
        if (kind === 'pinup-walls')
          for (const u of [-0.85, -0.17, 0.51])
            p.box(x + u, -1.31, 1.05, 0.57, 0.018, 0.65)
      }

      if (kind === 'writing-stations') table(p, -1.5, 0.12, 2.4, 0.64, 1)
      if (kind === 'presentation-boards') {
        table(p, 1.54, 0.14, 1.64, 0.68)
        screen(p, 1.43, 0.12, 0.76, 0.56)
      }

      break
    case 'portfolio-racks':
      for (const x of [-2.7, 0.15]) {
        p.box(x, -1.5, 0, 2.55, 1.08, 0.15)
        for (let u = 0; u < 2.55; u += 0.38)
          p.box(x + u, -1.5, 0.15, 0.045, 1.08, 1.09, 'g')
      }

      table(p, -1.48, 0.6, 2.14, 0.62)
      break
    case 'media-lockers':
    case 'patch-racks':
      for (const x of [-2.6, -1.74, -0.88])
        rack(p, x, -1.6, kind === 'patch-racks')

      table(p, 1.57, -0.85, 2.08, 0.9)
      screen(p, 1.5, -0.99, 0.76, 0.74)
      if (kind === 'patch-racks') {
        p.box(1.34, -0.65, 0.76, 0.44, 0.24, 0.027, 'g')
        for (const u of [1.39, 1.55])
          p.box(u, -0.62, 0.787, 0.09, 0.09, 0.04, 'k')
      }

      break
    case 'projection-console':
      board(p, -1.5, -1.42, 2.58)
      table(p, 1.45, -0.6, 2.24, 0.94)
      p.box(0.59, -0.84, 0.76, 0.69, 0.49, 0.19)
      p.cylY(0.78, -0.39, 0.86, 0.068, 0.07, 10, 'g')
      screen(p, 1.89, -0.86, 0.76, 0.48)
      break
    case 'sensor-turntable':
    case 'reference-bench':
      for (const x of [-1.57, 1.57]) table(p, x, -0.89, 2.4, 1.12, 0.9)

      if (kind === 'sensor-turntable') {
        p.cylZ(-1.57, -0.91, 0.9, 0.46, 0.14, 20)
        p.cylZ(-1.57, -0.91, 1.04, 0.3, 0.08, 20, 'g')
        p.box(-1.73, -1, 1.12, 0.32, 0.18, 0.09, 'k')
      } else openBook(p, -1.58, -0.8, 0.9)

      screen(p, 1.65, -1.11, 0.9, 0.74)
      p.box(1.41, -0.61, 0.9, 0.49, 0.18, 0.027, 'k')
      break
    case 'forum-check-in':
    case 'visitor-desk':
      table(p, -1.53, -0.85, 2.24, 0.89)
      p.box(-2.64, -0.44, 0, 2.24, 0.065, 0.7, 'g')
      openBook(p, -1.6, -0.78, 0.76)
      if (kind === 'forum-check-in') board(p, 1.57, -1.05, 1.55)
      else {
        for (const x of [0.73, 1.69]) {
          p.box(x, -0.96, 0, 0.55, 0.58, 0.45)
          p.box(x, -0.96, 0.45, 0.55, 0.08, 0.44)
        }
      }

      break
  }

  return [[kind, p]]
}

// Two people share a level table. The aisle down its centre stays open, and
// each pair exits behind its chairs before reaching the main classroom aisle.
export function pairedDesks(
  piece: RoomPiece,
  w: number,
  d: number,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const p = piece('paired-class-desks'),
    front = -d / 2

  board(piece('seminar-board'), 0, front + 0.35, Math.min(3.6, w - 0.8))

  const pairs = Math.max(1, Math.floor((w / 2 - 0.9) / 2.05))

  for (let yy = front + 1.75; yy + 1.52 < d / 2; yy += 2.12)
    for (const side of [-1, 1])
      for (let col = 0; col < pairs; col++) {
        const x = side * (0.76 + (col + 0.5) * 2.05)

        table(p, x, yy, 1.89, 0.64)
        for (const offset of [-0.5125, 0.5125]) {
          const sx = x + offset,
            sy = yy + 0.88

          p.box(sx - 0.21, sy - 0.21, 0, 0.42, 0.42, 0.45)
          p.box(sx - 0.2, sy + 0.18, 0.45, 0.4, 0.055, 0.37)
          p.box(sx - 0.16, yy - 0.02, 0.76, 0.32, 0.22, 0.018)
          seats.push([sx, sy, -Math.PI / 2, 0, 0.45])
          tasks.push({ deskTask: 'takingNotes' })
        }
      }
}

export function teamSeminar(
  piece: RoomPiece,
  w: number,
  d: number,
  seats: RoomSeat[],
  tasks: RoomStation[],
  exits: Map<RoomSeat, PlanPoint[]>,
) {
  const p = piece('team-worktables'),
    front = -d / 2

  board(piece('seminar-board'), 0, front + 0.36, 2.65)
  for (let y = front + 2.27; y + 1.38 < d / 2; y += 3.15)
    for (const side of [-1, 1]) {
      const x = side * (w / 2 - 1.76)
      const spots: DiningSpots = { dine: [] }

      dining(p, spots, x, y, 0, 2.12, 4, 0.9, 0.72)
      for (const person of spots.dine) {
        const [u, v] = person.at
        const rear = y + Math.sign(v - y) * 1.36
        const seat: RoomSeat = [u, v, person.h, 0, 0.45]

        p.box(u - 0.18, y + Math.sign(v - y) * 0.12, 0.76, 0.36, 0.2, 0.018)
        exits.set(seat, [
          [x, v],
          [x, rear],
          [side * 0.26, rear],
        ])
        seats.push(seat)
        tasks.push({ deskTask: 'takingNotes' })
      }
    }
}
