import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import type { Bounds } from '../../kernel/footprint'
import { openBook } from '../../models/book'
import { standingVisit } from '../../sim/activities/indoor-task'
import type {
  AddRoom,
  Fits,
  MakeRoom,
  RoomLayout,
  StudyDesk,
} from '../buildings/interior-layout-types'
import type {
  DiningSpots,
  FurniturePart,
  PlanPoint,
  RoomPiece,
  RoomSeat,
  RoomStation,
  ToWorld,
} from '../buildings/room-types'
import { diningChairOffset } from '../buildings/visit-room'
import { collectionBay } from './library-collections'

function bookcase(p: FurniturePart, x: number, y: number, length: number) {
  for (const z of [0.08, 0.55, 1.02, 1.49, 1.96])
    p.box(x, y, z, length, 0.55, 0.06)

  for (const end of [x, x + length - 0.07]) p.box(end, y, 0, 0.07, 0.55, 2.05)

  for (let row = 0; row < 4; row++) {
    const bottom = 0.14 + row * 0.47

    for (let i = 0, dx = 0.12; dx < length - 0.32; i++, dx += 0.26) {
      if ((row + i) % 9 === 4) continue

      const height = 0.23 + 0.035 * ((i + 2 * row) % 5)

      p.box(
        x + dx,
        y + 0.12,
        bottom,
        0.17 + 0.02 * (i % 3),
        0.38,
        height,
        (i + row) % 4 ? 'k' : 'n',
      )
    }
  }
}

// Keep one reader per bay on the side aisle leading to these shelves.
// Positions are local to the same room as the chair, including on rotated wings.
export function furnishLibrary(
  kind: string,
  piece: RoomPiece,
  desk: StudyDesk,
  w: number,
  d: number,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const back = -d / 2
  const face = -Math.PI / 2

  if (kind.startsWith('library-')) {
    collectionBay(kind.slice(8), piece, desk, seats, tasks, bookcase)

    return
  }

  if (kind === 'e-resources') {
    const tables = piece('database-workstations')
    const docks = piece('headphone-docks')

    for (const x of [-1.12, 1.12]) {
      desk(tables, x, -0.05)
      // A matte bezel and separate results and preview panes read at cutaway scale.
      tables.box(x - 0.16, -0.29, 0.8, 0.32, 0.18, 0.028, 'k')
      tables.box(x - 0.045, -0.25, 0.828, 0.09, 0.09, 0.16)
      tables.box(x - 0.43, -0.28, 0.98, 0.86, 0.065, 0.51, 'k')
      tables.box(x - 0.39, -0.213, 1.02, 0.78, 0.015, 0.43, 'g')
      tables.box(x + 0.05, -0.196, 1.06, 0.25, 0.012, 0.31)
      for (const z of [1.11, 1.19, 1.27, 1.35])
        tables.box(x - 0.34, -0.197, z, 0.27, 0.013, 0.023)

      tables.box(x - 0.25, 0.033, 0.8, 0.49, 0.16, 0.028, 'k')
      tables.box(x + 0.33, 0.05, 0.8, 0.09, 0.13, 0.033)

      seats.push([x, 0.75, face, 0, 0.47])
      tasks.push({ deskTask: x < 0 ? 'readingDatabase' : 'listeningAudio' })
    }

    // Headset cradles at the ends of the desk. The curved band joins both cups.
    for (const x of [-1.68, 1.68]) {
      docks.box(x - 0.11, -0.38, 0.8, 0.22, 0.19, 0.03)
      docks.box(x - 0.022, -0.32, 0.83, 0.044, 0.045, 0.26)
      for (const side of [-1, 1]) {
        docks.box(
          x + side * 0.092 - 0.026,
          -0.33,
          0.935,
          0.052,
          0.094,
          0.13,
          'k',
        )
        docks.box(x + side * 0.09 - 0.014, -0.3, 1.045, 0.028, 0.04, 0.085)
      }

      docks.box(x - 0.098, -0.3, 1.12, 0.196, 0.04, 0.023, 'k')
    }

    return
  }
  if (kind === 'stacks') {
    bookcase(piece('stack-shelves'), -w / 2 + 0.32, back + 0.35, w - 0.64)

    const atlas = piece('atlas-stand')

    for (const x of [-0.58, 0.49]) atlas.box(x, 0.83, 0, 0.09, 0.62, 0.94)

    atlas.box(-0.67, 0.8, 0.94, 1.34, 0.72, 0.07)
    openBook(atlas, 0, 1, 1.01)

    return
  }
  if (kind === 'reading' || kind === 'reading-room') {
    bookcase(piece('shelves'), -w / 2 + 0.35, back + 0.35, w - 0.7)

    const desks = piece('reading-desks')

    if (kind === 'reading-room') {
      desk(desks, 0, 0.25)

      const spine = openBook(desks, 0, 0.47, 0.8)

      seats.push([0, 1.05, face, 0, 0.47])
      tasks.push({ deskTask: 'turningPages', spine })

      return
    }

    const spots: DiningSpots = { dine: [] }
    const length = w - 2.6
    const middle = 0.72

    dining(desks, spots, 0, middle, 0, length, 4, diningChairOffset)
    for (const {
      at: [x, y],
      h,
    } of spots.dine) {
      seats.push([x, y, h, 0])

      const spine = openBook(
        desks,
        x,
        middle + Math.sign(y - middle) * 0.32,
        0.76,
      )

      tasks.push({ deskTask: 'turningPages', spine })
    }

    const [x, y] = seats[0]

    tasks[0].trip = {
      stops: [
        [-1.52, y],
        [-1.52, back + 1.43],
        [x, back + 1.43],
      ],
      facing: face,
      task: 'browsingShelves',
    }

    return { kind: 'reading', y: middle, length }
  }

  if (kind === 'periodicals') {
    const rack = piece('periodical-rack')
    const chairs = piece('lounge-chairs')

    for (let tier = 0; tier < 3; tier++) {
      const z = 0.22 + tier * 0.34
      const y = back + 0.75 - tier * 0.12

      rack.box(-1.7, y, z, 3.4, 0.23, 0.06)
      rack.box(-1.7, y + 0.18, z + 0.06, 3.4, 0.04, 0.075)
      for (let i = 0; i < 7; i++)
        rack.box(
          -1.56 + i * 0.46,
          y + 0.1,
          z + 0.06,
          0.34,
          0.045,
          0.31,
          i % 3 ? 'n' : 'g',
        )
    }

    for (const x of [-1.7, 1.64]) rack.box(x, back + 0.32, 0, 0.06, 0.68, 1.21)

    const table = piece('journal-table')

    table.box(-1.4, -0.17, 0.63, 2.8, 0.58, 0.07)
    for (const x of [-1.25, 1.2]) table.box(x, -0.15, 0, 0.07, 0.52, 0.63)

    for (const x of [-0.94, 0.94]) {
      chairs.box(x - 0.32, 0.74, 0, 0.64, 0.61, 0.44, 'g')
      chairs.box(x - 0.32, 1.28, 0.44, 0.64, 0.1, 0.46)
      for (const dx of [-0.37, 0.31])
        chairs.box(x + dx, 0.75, 0, 0.06, 0.56, 0.62)

      const spine = openBook(table, x, 0.27, 0.7)

      seats.push([x, 0.99, face, 0, 0.44])
      tasks.push({ deskTask: 'turningPages', spine })
    }

    tasks[0].trip = {
      stops: [
        [-1.75, 0.67],
        [-1.75, back + 1.61],
        [-0.94, back + 1.61],
      ],
      facing: face,
      task: 'choosingJournal',
    }

    return
  }

  const digital = kind === 'catalogue'
  const tables = piece(digital ? 'catalogue-terminals' : 'study-carrels')

  for (const x of [-1.05, 1.05]) {
    desk(tables, x, 0.2)
    seats.push([x, 1, face, 0, 0.47])
    if (digital) {
      tables.box(x - 0.05, 0.05, 0.8, 0.1, 0.1, 0.18)
      tables.box(x - 0.36, 0.02, 0.96, 0.72, 0.07, 0.44)
      tables.box(x - 0.33, 0.09, 0.99, 0.66, 0.012, 0.38, 'g')
      tables.box(x - 0.23, 0.29, 0.8, 0.46, 0.15, 0.026, 'k')
      tables.box(x + 0.31, 0.29, 0.8, 0.08, 0.12, 0.035)
    } else {
      tables.box(x - 0.7, -0.24, 0.8, 1.4, 0.05, 0.48)
      tables.box(x - 0.7, -0.22, 0.8, 0.045, 0.66, 0.4)
      openBook(tables, x, 0.31, 0.8)
    }

    tasks.push({ deskTask: digital ? 'catalogueSearch' : 'takingNotes' })
  }

  if (!digital) return

  const trolley = piece('book-trolley')

  for (const z of [0.2, 0.63]) {
    trolley.box(0.5, back + 0.45, z, 1.16, 0.55, 0.055)
    for (let i = 0; i < 5; i++)
      trolley.box(
        0.55 + 0.17 * i,
        back + 0.49,
        z + 0.055,
        0.13,
        0.42,
        0.26,
        i % 2 ? 'k' : 'n',
      )
  }

  for (const x of [0.5, 1.6]) {
    trolley.box(x, back + 0.46, 0.11, 0.055, 0.5, 0.75)
    for (const dy of [0.49, 0.9])
      trolley.cylY(x + 0.025, back + dy, 0.095, 0.095, 0.06, 8, 'k')
  }

  const scanner = piece('self-check')

  scanner.box(-1.62, back + 0.36, 0, 1.15, 0.6, 0.89)
  scanner.box(-1.51, back + 0.65, 0.89, 0.49, 0.25, 0.04, 'g')
  scanner.box(-1.03, back + 0.49, 0.89, 0.08, 0.1, 0.21)
  scanner.box(-1.2, back + 0.48, 1.1, 0.42, 0.08, 0.28, 'g')
  tasks[0].trip = {
    stops: [
      [-1.99, 0.72],
      [-1.99, back + 1.47],
      [-1.19, back + 1.47],
    ],
    facing: face,
    task: 'scanningBook',
  }
}

// Cumulative shares, measured outwards from the entrance after aisle spacing
// and stair clearance. Upper floors can devote a whole wing to one collection.
const collectionZones: Record<'digital' | 'print', [number, string][][]> = {
  digital: [
    [
      [0.3, 'e-resources'],
      [0.4, 'periodicals'],
      [0.52, 'stacks'],
      [0.72, 'reading'],
      [1, 'carrels'],
    ],
    [
      [0.54, 'e-resources'],
      [0.69, 'stacks'],
      [0.86, 'reading'],
      [1, 'carrels'],
    ],
    [
      [0.24, 'e-resources'],
      [0.38, 'periodicals'],
      [0.72, 'reading'],
      [1, 'carrels'],
    ],
    [
      [0.13, 'e-resources'],
      [0.24, 'stacks'],
      [0.4, 'reading'],
      [1, 'carrels'],
    ],
  ],
  print: [
    [
      [0.16, 'periodicals'],
      [0.33, 'stacks'],
      [0.72, 'reading'],
      [1, 'carrels'],
    ],
    [
      [0.08, 'periodicals'],
      [0.6, 'stacks'],
      [0.78, 'reading'],
      [1, 'carrels'],
    ],
    [
      [0.14, 'periodicals'],
      [0.32, 'stacks'],
      [0.76, 'reading'],
      [1, 'carrels'],
    ],
    [
      [0.1, 'stacks'],
      [0.3, 'reading'],
      [1, 'carrels'],
    ],
  ],
}

// Start with the public service desk at the entrance, then group periodicals
// and stacks together. The far end of the floor is the quiet study area.
export function libraryFloor(
  bounds: Bounds,
  w: number,
  d: number,
  fits: Fits,
  door: PlanPoint,
  furnish: MakeRoom,
  add: AddRoom,
  toWorld: ToWorld,
  angle: number,
  digitalLibrary: boolean,
  level = 1,
) {
  const bays = []

  for (
    let row = 0, y = bounds.minY + 0.45 + d / 2;
    y < bounds.maxY - d / 2 - 0.29;
    y += d + 1.6 + (++row % 3 === 0 ? 1.35 : 0)
  )
    for (
      let col = 0, x = bounds.minX + 0.45 + w / 2;
      x < bounds.maxX - w / 2 - 0.29;
      x += w + (++col % 3 === 0 ? 1.7 : 0.38)
    )
      if (fits(x, y, w, d)) bays.push({ x, y })

  // A doorway can split the first row of a small branch. Try the other
  // end of that row before dropping a whole collection from the floor.
  if (bays.length > 0 && bays.length < 7) {
    for (
      let y = bounds.minY + 0.45 + d / 2;
      y < bounds.maxY - d / 2 - 0.29;
      y += 0.4
    )
      for (
        let x = bounds.maxX - 0.45 - w / 2;
        x > bounds.minX + w / 2 + 0.29;
        x -= 0.4
      ) {
        if (
          bays.some(
            (b) => Math.abs(x - b.x) < w + 0.34 && Math.abs(y - b.y) < d + 1.27,
          )
        )
          continue
        if (fits(x, y, w, d)) bays.push({ x, y })
      }
  }

  const distance = ({ x, y }: { x: number; y: number }) =>
    Math.hypot(x - door[0], y - door[1])

  bays.sort((a, b) => distance(a) - distance(b))

  const rooms = new Map<string, RoomLayout>()
  const readers = []

  const index = (level - 1) % 4

  const zones =
    collectionZones[digitalLibrary ? 'digital' : 'print'][
      bays.length >= 20 ? index : 0
    ]

  const compact = [
    'catalogue',
    'e-resources',
    'e-resources',
    'reading',
    'periodicals',
    'stacks',
    'carrels',
  ]

  const collection = digitalLibrary
    ? ['device-lending', 'overhead-scanner', 'media-review', 'quiet-monitors']
    : ['hold-shelves', 'parallel-stacks', 'map-drawers', 'reference-carrels']

  // Checkout and equipment loans belong at the entrance. Keep shared screens
  // together, and individual reference seats in the quiet end beyond the stacks.
  const start =
    level === 1
      ? 1
      : Math.max(1, Math.floor(bays.length * [0, 0.25, 0.43, 0.7][index]))

  const count =
    level === 1 || collection[index] === 'overhead-scanner'
      ? 1
      : Math.max(1, Math.floor(bays.length * (level === 4 ? 0.22 : 0.13)))

  for (const [i, { x, y }] of bays.entries()) {
    let kind =
      bays.length < 4
        ? 'reading'
        : i === 0
          ? 'catalogue'
          : digitalLibrary && bays.length < 12
            ? (compact[i] ?? 'reading')
            : (zones.find(([end]) => i / bays.length <= end)?.[1] ?? 'reading')

    if (!digitalLibrary && bays.length >= 5 && bays.length < 7)
      kind = [
        'catalogue',
        'periodicals',
        'stacks',
        'reading',
        'carrels',
        'reading',
      ][i]

    if (bays.length >= 20 && i >= start && i < start + count)
      kind = 'library-' + collection[index]

    const layout = rooms.get(kind) ?? furnish(kind, w, d)

    rooms.set(kind, layout)

    const sign = y < door[1] ? -1 : 1

    add(layout, x, y, sign)
    if (kind === 'stacks' && readers.length < 5) {
      const point = (u: number, v: number) =>
        toWorld(x + sign * u, y + sign * v)

      const facing = angle + (sign === 1 ? 0 : Math.PI)

      readers.push({
        ...standingVisit(
          [point(0, 0.32), point(0, -d / 2 + 1.4)],
          [facing + Math.PI / 2, facing - Math.PI / 2],
          ['consultingAtlas', 'browsingShelves'],
          i * 2.7,
        ),
        roomKind: 'reading',
        seatRank: (i * 0.618) % 1,
      })
    }
  }

  return readers
}

let headphones: ReturnType<Part['build']> | undefined

export function readerHeadphones() {
  if (!headphones) {
    const p = new Part()

    for (const y of [-0.151, 0.115]) {
      p.cylY(0, y, 1.604, 0.067, 0.037, 12, 'k')
      p.box(-0.021, y + 0.004, 1.644, 0.045, 0.029, 0.091, 'k')
    }

    p.box(-0.025, -0.138, 1.731, 0.05, 0.276, 0.026, 'k')
    headphones = p.build('headphones')
  }

  return headphones.clone()
}
