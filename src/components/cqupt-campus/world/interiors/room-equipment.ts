import { openBook } from '../../models/book'
import { mealTray } from '../../models/meal-tray'
import type { RoomPiece, RoomSeat, RoomStation } from '../buildings/room-types'

// The backs of the office and lab share a worktop. Leave a clear path around
// the outside of the first desk so its occupant can use the equipment.
export function workroom(
  kind: 'lab' | 'office',
  piece: RoomPiece,
  w: number,
  d: number,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const back = -d / 2 + 0.3
  const [sx, sy] = seats[0]
  const lab = kind === 'lab'
  const kit = piece(lab ? 'bench-instruments' : 'printer')

  if (lab) {
    // Screen, graticule, two input sockets and the board under test.
    kit.box(sx - 0.34, back + 0.07, 0.9, 0.69, 0.37, 0.39)
    kit.box(sx - 0.3, back + 0.44, 0.96, 0.41, 0.018, 0.26, 'g')
    for (const dx of [0.18, 0.27])
      kit.cylY(sx + dx, back + 0.44, 1.07, 0.027, 0.035, 8, 'k')

    const boards = piece('test-boards')

    for (const [x] of seats) {
      boards.box(x - 0.27, -0.4, 0.8, 0.54, 0.19, 0.028, 'g')
      for (const dx of [-0.2, -0.04, 0.12])
        boards.box(x + dx, -0.35, 0.828, 0.08, 0.065, 0.035, 'k')
    }
  } else {
    kit.box(sx - 0.34, back + 0.05, 0.9, 0.7, 0.47, 0.32)
    kit.box(sx - 0.26, back + 0.12, 1.22, 0.54, 0.29, 0.05, 'g')
    kit.box(sx - 0.24, back + 0.52, 1.03, 0.48, 0.02, 0.08, 'k')
    kit.box(sx - 0.18, back + 0.52, 1.03, 0.36, 0.09, 0.016)

    const files = piece('file-trays')

    for (let i = 0; i < 6; i++)
      files.box(
        0.36 + i * 0.15,
        back + 0.12,
        0.9,
        0.12,
        0.38,
        0.42,
        i % 3 ? 'n' : 'g',
      )

    for (const [x] of seats)
      files.box(x - 0.2, -0.45, 0.8, 0.4, 0.18, 0.025, 'k')
  }

  tasks.push(
    ...seats.map(() => ({ deskTask: lab ? 'testingBoard' : 'typingNotes' })),
  )

  const aisle = -w / 2 + 0.38

  tasks[0].trip = {
    stops: [
      [aisle, sy - 0.28],
      [aisle, back + 0.93],
      [sx, back + 0.93],
    ],
    facing: -Math.PI / 2,
    task: lab ? 'adjustingScope' : 'sortingFiles',
  }
}

export function clinicalEquipment(
  piece: RoomPiece,
  w: number,
  d: number,
  seat: RoomSeat,
): RoomStation {
  const back = -d / 2
  const side = w / 2 - 0.86
  const cart = piece('clinical-trolley')

  for (const z of [0.21, 0.84])
    cart.box(side - 0.4, back + 0.34, z, 0.8, 0.49, 0.055)

  for (const x of [side - 0.37, side + 0.31])
    for (const y of [back + 0.37, back + 0.75]) {
      cart.cylY(x, y, 0.08, 0.08, 0.05, 8, 'k')
      cart.box(x - 0.02, y, 0.12, 0.04, 0.045, 0.74)
    }

  for (const x of [side - 0.23, side - 0.06]) {
    cart.cylZ(x, back + 0.55, 0.895, 0.065, 0.17, 8)
    cart.cylZ(x, back + 0.55, 1.065, 0.045, 0.04, 8, 'k')
  }

  cart.box(side + 0.06, back + 0.43, 0.895, 0.26, 0.23, 0.12)

  const screen = piece('privacy-screen')
  const rail = -w / 2 + 1.34

  for (const dy of [0.46, 1.75])
    screen.box(rail - 0.15, back + dy, 0, 0.3, 0.07, 0.08)

  screen.box(rail, back + 0.46, 0.08, 0.05, 1.36, 1.47, 'g')
  openBook(piece('patient-records'), seat[0], seat[1] - 0.65, 0.8)

  const aisle = w / 2 - 0.33

  return {
    deskTask: 'charting',
    trip: {
      stops: [
        [aisle, seat[1] - 0.28],
        [aisle, back + 1.37],
        [side, back + 1.37],
      ],
      facing: -Math.PI / 2,
      task: 'checkingSupplies',
    },
  }
}

export function mealSettings(
  piece: RoomPiece,
  seats: RoomSeat[],
  movable?: RoomSeat,
) {
  const trays = piece('meal-trays')

  for (const [x, y] of seats) {
    const near = Math.sign(y) * 0.29

    if (y !== movable?.[1] || x !== movable?.[0]) mealTray(trays, x, near, 0.76)

    trays.cylZ(x + 0.185, near - Math.sign(y) * 0.17, 0.76, 0.052, 0.12, 8)
  }
}

export function trayReturn(
  piece: RoomPiece,
  w: number,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  // A smaller table in the return bay leaves a working aisle on the right.
  const p = piece('tray-return')
  const x = w / 2 - 0.62

  p.box(x, -0.65, 0, 0.5, 1.29, 0.87)
  p.box(x - 0.03, -0.67, 0.87, 0.56, 1.33, 0.055)
  for (let i = 0; i < 4; i++)
    p.box(x + 0.065, -0.48, 0.925 + i * 0.03, 0.36, 0.52, 0.025, 'g')

  const [sx, sy] = seats[1]

  tasks[1].trip = {
    stops: [
      [sx + 1.05, sy - 0.28],
      [x - 0.46, sy - 0.28],
      [x - 0.46, 0.31],
    ],
    facing: 0,
    task: 'returningTray',
  }
}

export function bedsideSupplies(piece: RoomPiece, d: number, hotel: boolean) {
  const y = -d / 2 + 0.4
  const lamp = piece('bedside-lamps')

  lamp.box(-0.29, y, 0, 0.58, 0.56, 0.55)
  lamp.cylZ(0, y + 0.22, 0.55, 0.12, 0.035, 10)
  lamp.cylZ(0, y + 0.22, 0.585, 0.024, 0.27, 8)
  lamp.cylZ(0, y + 0.22, 0.855, 0.18, 0.18, 10)

  const supplies = piece(hotel ? 'guest-supplies' : 'household-items')

  supplies.box(-0.59, 0.04, 0.8, 0.38, 0.24, 0.035, 'g')
  supplies.cylZ(-0.5, 0.16, 0.835, 0.065, 0.12, 10)
  supplies.cylZ(-0.31, 0.16, 0.835, 0.08, 0.19, 10)
}

export function foyerNotices(piece: RoomPiece, d: number): RoomStation {
  const wall = d / 2 - 0.24
  const notice = piece('notice-board')

  for (const x of [-1.27, 0.45]) notice.box(x, wall, 0, 0.06, 0.07, 1.64)

  notice.box(-1.38, wall - 0.08, 0.85, 2.03, 0.08, 0.83, 'g')
  for (const [x, z] of [
    [-1.24, 1.05],
    [-0.76, 1.19],
    [-0.33, 1],
    [0.13, 1.17],
  ])
    notice.box(x, wall - 0.095, z, 0.31, 0.015, 0.34)

  const rack = piece('leaflet-rack')

  rack.box(0.8, wall - 0.38, 0, 0.66, 0.38, 0.09)
  rack.box(1.1, wall - 0.24, 0.09, 0.075, 0.08, 1.03)
  for (const z of [0.64, 0.93]) {
    rack.box(0.8, wall - 0.34, z, 0.66, 0.24, 0.095)
    for (const x of [0.86, 1.14])
      rack.box(x, wall - 0.25, z + 0.095, 0.23, 0.035, 0.19, 'g')
  }

  return {
    trip: {
      stops: [
        [-1.16, 0.68],
        [-1.16, wall - 0.55],
        [-0.35, wall - 0.55],
      ],
      facing: Math.PI / 2,
      task: 'readingNotices',
    },
  }
}

export function warmupBay(piece: RoomPiece): RoomStation {
  const mat = piece('warmup-mat')

  mat.box(-0.92, -1.49, 0, 1.84, 0.92, 0.025, 'g')

  const kit = piece('sports-kit')

  for (const x of [1.35, 1.65]) {
    kit.cylZ(x, -1.37, 0, 0.072, 0.23, 10)
    kit.cylZ(x, -1.37, 0.23, 0.048, 0.045, 8, 'k')
  }

  kit.box(1.21, -1.13, 0, 0.71, 0.34, 0.08)

  return {
    trip: {
      stops: [
        [-1.25, 0.68],
        [-1.25, -1.04],
        [0, -1.04],
      ],
      facing: Math.PI / 2,
      task: 'stretching',
    },
  }
}

export function canteenCounter(
  piece: RoomPiece,
  w: number,
  d: number,
  soup: boolean,
) {
  const x = -w / 2
  const y = -d / 2
  const counter = piece('serving-counter')
  const warmers = piece(soup ? 'soup-kettles' : 'rice-warmers')
  const till = piece('order-readers')
  const pickup = piece('meal-pickup')

  counter.box(x + 0.3, y + 1.3, 0, w - 0.6, 0.78, 0.94)
  for (const u of [-0.53, 0.21])
    counter.box(u, y + 1.42, 0.94, 0.55, 0.42, 0.075, 'k')

  // Leave the centre open for handing over dishes. A card reader and
  // stack of trays distinguish the two sides even when the hall is empty.
  till.box(-1.45, y + 1.72, 0.94, 0.32, 0.19, 0.055)
  till.box(-1.42, y + 1.74, 0.995, 0.26, 0.135, 0.022, 'g')
  for (let i = 0; i < 3; i++)
    pickup.box(0.99, y + 1.53, 0.94 + i * 0.026, 0.46, 0.33, 0.024, 'g')

  const end = x + 0.36

  warmers.box(end, y + 0.12, 0, 0.77, 0.96, 0.75)
  warmers.cylZ(end + 0.39, y + 0.57, 0.75, 0.31, soup ? 0.51 : 0.32, 12)
  if (soup) {
    warmers.box(end + 0.02, y + 0.43, 1.13, 0.72, 0.09, 0.06, 'k')
    warmers.cylZ(end + 0.39, y + 0.57, 1.26, 0.32, 0.034, 12)
  } else {
    warmers.cylZ(end + 0.39, y + 0.57, 1.07, 0.32, 0.06, 12, 'g')
    warmers.box(end + 0.28, y + 0.5, 1.13, 0.22, 0.07, 0.06, 'k')
  }
}
