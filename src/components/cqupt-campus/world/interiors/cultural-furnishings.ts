import { openBook } from '../../models/book'
import type { RegisterSeat } from '../buildings/interior-layout-types'
import type { FurniturePart, RoomPiece } from '../buildings/room-types'

function trestle(
  part: FurniturePart,
  x: number,
  y: number,
  w: number,
  d: number,
  z = 0.78,
) {
  part.box(x, y, z - 0.075, w, d, 0.075)
  for (const end of [x + 0.18, x + w - 0.28]) {
    part.box(end, y + 0.1, 0, 0.1, d - 0.2, z - 0.075)
    part.box(end - 0.13, y + 0.07, 0, 0.36, d - 0.14, 0.07, 'k')
  }
}

function stools(
  part: FurniturePart,
  seat: RegisterSeat,
  positions: [number, number, number][],
  task: string,
) {
  for (const [x, y, h] of positions) {
    part.cylZ(x, y, 0, 0.16, 0.4, 8)
    part.cylZ(x, y, 0.4, 0.27, 0.06, 12, 's')
    seat(x, y, h, task)
  }
}

export function exhibitionSpine(piece: RoomPiece) {
  const spine = piece('gallery-spine'),
    cases = piece('story-vitrines')

  const panels = [-5.8, -1.85, 2.1]

  for (const x of panels) {
    const y = x === -1.85 ? -1.04 : -2.13

    for (const foot of [x + 0.13, x + 3.15]) {
      spine.box(foot - 0.13, y - 0.24, 0, 0.34, 0.62, 0.08, 'k')
      spine.box(foot, y, 0.08, 0.09, 0.09, 1.93)
    }

    spine.box(x, y, 0.58, 3.41, 0.12, 1.44)
    spine.box(x + 0.19, y + 0.13, 0.79, 1.34, 0.023, 0.95, 'g')
    for (const z of [1.12, 1.35, 1.58])
      spine.box(x + 1.74, y + 0.13, z, 1.31, 0.025, 0.064, 'k')
  }

  for (const x of [-7.35, 3.92]) {
    cases.box(x, 0.65, 0, 2.5, 1.29, 0.76, 's')
    cases.box(x - 0.05, 0.6, 0.76, 2.6, 1.39, 0.07, 'k')
    for (const u of [x + 0.15, x + 1.44]) {
      cases.box(u, 0.82, 0.83, 0.86, 0.78, 0.08)
      cases.box(u + 0.08, 0.96, 0.91, 0.67, 0.48, 0.14, 'g')
    }

    cases.box(x, 0.65, 1.08, 2.5, 1.29, 0.045, 'g')
  }
}

export function fabrication(piece: RoomPiece) {
  const surface = piece('fabrication-bench'),
    rack = piece('panel-drying-rack')

  trestle(surface, -4.7, -0.64, 9.4, 1.28)
  surface.box(-3.98, -0.42, 0.78, 3.26, 0.84, 0.026, 'g')
  for (const y of [-0.42, 0.34])
    surface.box(-3.98, y, 0.806, 3.26, 0.045, 0.026, 'k')

  for (const x of [0.48, 1.95, 3.42]) {
    surface.cylY(x, -0.56, 0.89, 0.1, 1.02, 12, 's')
    surface.box(x - 0.38, 0.12, 0.78, 0.64, 0.37, 0.024)
  }

  for (const x of [-3.65, 3.31]) rack.box(x, -2.53, 0, 0.1, 0.99, 1.74)

  for (let z = 0.22; z < 1.7; z += 0.31) {
    rack.box(-3.65, -2.53, z, 7.06, 0.94, 0.045)
    rack.box(-3.11, -2.42, z + 0.045, 5.96, 0.72, 0.035, 's')
  }
}

export function wallProblems(piece: RoomPiece) {
  const boards = piece('problem-wall')

  for (const x of [-4.4, -1.43, 1.54]) {
    boards.box(x, -0.23, 0.12, 2.86, 0.37, 1.76)
    boards.box(x + 0.09, 0.15, 0.49, 2.68, 0.04, 1.24, 'g')
    boards.box(x + 0.12, 0.12, 0.41, 2.61, 0.15, 0.065)
    boards.box(x + 0.33, 0.2, 0.85, 2.1, 0.02, 0.031, 'k')
    for (let i = 0; i < 7; i++) {
      const u = i * 0.23,
        z = 0.86 + (i - 2) * (i - 2) * 0.035

      boards.box(x + 0.38 + u, 0.2, z, 0.24, 0.03, 0.043)
    }
  }
}

export function plotters(piece: RoomPiece) {
  const counter = piece('plotting-bench')

  trestle(counter, -3.96, -0.58, 7.92, 1.16)
  counter.box(-3.46, -0.52, 0.78, 2.84, 0.85, 0.6, 'k')
  counter.box(-3.27, 0.23, 0.99, 2.46, 0.34, 0.05)
  counter.box(-3.17, 0.35, 0.86, 2.27, 0.41, 0.031)
  for (const x of [0.22, 1.06, 1.9, 2.74])
    counter.cylY(x, -0.51, 0.9, 0.12, 1.03, 12, 's')
}

export function paperForum(piece: RoomPiece, seat: RegisterSeat) {
  const ring = piece('paper-forum')
  const places: [number, number, number][] = []

  // Two arcs leave sightlines and ways into the roundtable on both sides.
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * 2 * i) / 12,
      x = 4.42 * Math.cos(a),
      y = 2.05 * Math.sin(a)

    if (i !== 0 && i !== 6) places.push([x, y, a + Math.PI])
  }

  for (const x of [-2.25, 2.25]) ring.cylZ(x, 0, 0, 0.45, 0.73, 16)

  const oval: [number, number, number][] = Array.from(
    { length: 32 },
    (_, i) => {
      const a = (i * Math.PI) / 16

      return [3.63 * Math.cos(a), 1.42 * Math.sin(a), 0.73]
    },
  )

  ring.extrude(oval, [0, 0, 0.065], 's', { seams: false })
  stools(ring, seat, places, 'discussingPaper')
}

export function cloakroom(piece: RoomPiece) {
  const rails = piece('cloakroom')

  for (const x of [-3.95, 0, 3.65]) {
    rails.box(x, -0.33, 0, 0.11, 0.68, 0.07)
    rails.box(x, -0.05, 0.07, 0.1, 0.11, 1.59)
  }

  rails.box(-3.95, -0.06, 1.66, 7.71, 0.12, 0.09, 'k')
  for (let i = 0; i < 12; i++) {
    const x = -3.62 + i * 0.61

    rails.box(x, -0.06, 1.49, 0.035, 0.26, 0.2)
    rails.box(x - 0.19, 0.03, 0.67, 0.43, 0.14, 0.82, i % 3 ? 'n' : 'g')
  }
}

export function posterReception(piece: RoomPiece) {
  const wall = piece('poster-reception')

  for (let i = 0; i < 3; i++) {
    const x = -3.75 + i * 2.52

    wall.box(x, -0.18, 0, 2.32, 0.36, 0.14)
    wall.box(x + 0.09, -0.07, 0.14, 2.14, 0.14, 1.76)
    wall.box(x + 0.19, 0.075, 0.66, 0.83, 0.032, 0.98, 'g')
    for (const z of [0.79, 1.12, 1.43])
      wall.box(x + 1.12, 0.075, z, 0.91, 0.032, 0.09)
  }
}

export function soundConsole(piece: RoomPiece) {
  const console = piece('sound-console')

  trestle(console, -3.24, -0.68, 6.48, 1.36, 0.84)
  for (const x of [-2.97, -0.87, 1.23]) {
    console.box(x, -0.59, 0.84, 1.68, 0.43, 0.18, 'k')
    console.box(x + 0.07, -0.53, 1.02, 1.54, 0.32, 0.025, 'g')
    for (let i = 0; i < 5; i++) {
      console.box(x + 0.17 + i * 0.29, 0.04, 0.84, 0.045, 0.43, 0.022, 'k')
      console.box(
        x + 0.11 + i * 0.29,
        0.09 + (i % 3) * 0.09,
        0.868,
        0.16,
        0.09,
        0.056,
      )
    }
  }
}

export function benchBooks(piece: RoomPiece, seat: RegisterSeat) {
  const benches = piece('research-benches')

  for (const y of [-1.82, 1.17]) {
    trestle(benches, -4.67, y, 9.34, 0.8)

    const positions: [number, number, number][] = []

    for (let i = 0; i < 6; i++) {
      const x = -3.8 + i * 1.52

      benches.box(x - 0.42, y + 0.04, 0.78, 0.84, 0.07, 0.49, 'k')
      benches.box(x - 0.38, y + 0.118, 0.83, 0.76, 0.025, 0.41, 'g')
      benches.box(x - 0.26, y + 0.31, 0.78, 0.52, 0.16, 0.027, 'k')
      positions.push([x, y + 1.16, -Math.PI / 2])
    }

    stools(benches, seat, positions, 'readingDatabase')
  }
}

export function returnSorter(piece: RoomPiece) {
  const track = piece('rfid-return-sorter')

  trestle(track, -4.8, -0.45, 9.6, 0.9, 0.87)
  for (let i = 0; i < 21; i++)
    track.box(-4.64 + i * 0.45, -0.39, 0.87, 0.08, 0.78, 0.034, 'g')

  for (const x of [-1.96, 1.96]) {
    track.box(x, -0.51, 0.88, 0.15, 0.12, 0.84, 'k')
    track.box(x, 0.39, 0.88, 0.15, 0.12, 0.84, 'k')
    track.box(x, -0.51, 1.72, 0.15, 1.02, 0.1, 'k')
  }

  for (const x of [-4.19, -0.81, 2.86])
    track.box(x, -0.23, 0.91, 0.57, 0.43, 0.075, 's')
}

export function cameraCradle(piece: RoomPiece) {
  const kit = piece('camera-cradle')

  for (const x of [-3.4, 0.8]) {
    trestle(kit, x, -0.73, 2.7, 1.46)
    kit.box(x + 0.16, -0.58, 0.78, 2.38, 1.15, 0.07, 'k')
    openBook(kit, x + 1.15, -0.06, 0.86)
    for (const u of [x + 0.12, x + 2.43])
      kit.box(u, -0.6, 0.85, 0.09, 0.1, 1.1, 'k')

    kit.box(x + 0.12, -0.6, 1.95, 2.4, 0.1, 0.1, 'k')
    kit.box(x + 1.21, -0.59, 1.83, 0.3, 0.57, 0.12, 'g')
  }
}

export function soundBooths(piece: RoomPiece, seat: RegisterSeat) {
  const booths = piece('listening-booths')

  for (let i = 0; i < 4; i++) {
    const x = -5.1 + i * 2.59

    booths.box(x, -1.46, 0, 2.32, 0.13, 1.67)
    booths.box(x, -1.41, 0, 0.13, 2.36, 1.44, 's')
    if (i === 3) booths.box(x + 2.19, -1.41, 0, 0.13, 2.36, 1.44, 's')

    trestle(booths, x + 0.19, -1.11, 1.92, 0.7)
    booths.box(x + 0.78, -1.02, 0.78, 0.78, 0.09, 0.46, 'k')
    stools(booths, seat, [[x + 1.14, 0.21, -Math.PI / 2]], 'listeningAudio')
  }
}

export function collectionIslands(piece: RoomPiece, seat: RegisterSeat) {
  const islands = piece('collection-islands')

  for (const x of [-5.71, 0.84]) {
    for (const z of [0.18, 0.77, 1.36])
      islands.box(x, -0.37, z, 4.94, 0.74, 0.08)

    for (const u of [x, x + 4.83]) islands.box(u, -0.37, 0, 0.11, 0.74, 1.43)

    for (const z of [0.26, 0.85])
      for (let i = 0; i < 12; i++)
        islands.box(
          x + 0.19 + i * 0.38,
          -0.24,
          z,
          0.24,
          0.49,
          0.29 + (i % 3) * 0.05,
          i % 3 ? 'n' : 's',
        )
  }

  for (const y of [-2.25, 2.25]) {
    trestle(islands, -5.44, y - 0.29, 10.9, 0.58)

    const positions: [number, number, number][] = Array.from(
      { length: 7 },
      (_, i) => [
        -4.43 + i * 1.48,
        y + (y < 0 ? -0.76 : 0.76),
        y < 0 ? Math.PI / 2 : -Math.PI / 2,
      ],
    )

    for (const [x] of positions) openBook(islands, x, y, 0.78)

    stools(islands, seat, positions, 'turningPages')
  }
}

export function proofingMonitors(piece: RoomPiece, seat: RegisterSeat) {
  const units = piece('proofing-monitors')

  for (const x of [-4.4, 1.14]) {
    trestle(units, x, -1.8, 3.26, 3.6)
    for (const v of [-1.21, 0, 1.21]) {
      const ends = [
        [x - 0.6, 0.0],
        [x + 3.86, Math.PI],
      ]

      for (const [u, h] of ends) {
        const a = h ? u - 1.05 : u + 0.99

        units.box(a, v - 0.39, 0.78, 0.09, 0.78, 0.57, 'k')
        units.box(
          a + (h ? 0.097 : -0.015),
          v - 0.35,
          0.88,
          0.013,
          0.7,
          0.42,
          'g',
        )
        stools(units, seat, [[u, v, h]], 'readingDatabase')
      }
    }
  }
}

export function screeningRoom(piece: RoomPiece, seat: RegisterSeat) {
  const hall = piece('screening-room')

  hall.box(-4.78, -4.13, 0.46, 9.56, 0.18, 2.12, 'k')
  hall.box(-4.62, -3.93, 0.62, 9.24, 0.036, 1.8, 'w')
  for (const x of [-5.72, 5.19]) hall.box(x, -3.96, 0, 0.53, 0.67, 1.33, 'k')

  for (const y of [-1.61, 0.3, 2.21])
    for (const side of [-1, 1]) {
      const from = side < 0 ? -4.94 : 0.74

      for (let i = 0; i < 4; i++) {
        const x = from + i * 1.24

        hall.box(x, y, 0.12, 0.77, 0.71, 0.34, 's')
        hall.box(x, y + 0.62, 0.38, 0.77, 0.11, 0.49)
        seat(x + 0.385, y + 0.32, -Math.PI / 2, 'watchingScreening')
      }
    }
}

export function windowCarrels(piece: RoomPiece, seat: RegisterSeat) {
  const bays = piece('window-carrels')

  for (const y of [-1.76, 1.08]) {
    trestle(bays, -5.78, y, 11.56, 0.91)
    for (let i = 0; i < 7; i++) {
      const x = -5.67 + i * 1.61

      bays.box(x, y, 0.78, 0.06, 0.92, 0.49)
      bays.box(x + 0.08, y + 0.02, 0.78, 1.46, 0.06, 0.44)

      const outlet = piece('desk-outlets')

      outlet.box(x + 1.09, y + 0.085, 0.91, 0.28, 0.03, 0.14, 'k')
      for (const u of [x + 1.16, x + 1.26])
        outlet.box(u, y + 0.117, 0.945, 0.032, 0.012, 0.059)

      openBook(bays, x + 0.82, y + 0.49, 0.78)
      stools(bays, seat, [[x + 0.8, y + 1.25, -Math.PI / 2]], 'turningPages')
    }
  }
}

export function campusDiorama(piece: RoomPiece) {
  const model = piece('campus-diorama')

  // An uncovered campus relief is legible in the cutaway. The glazed panels
  // are at the plinth edges, leaving the pitched roofs and paths visible.
  const base = [
    [-2.61, -1.31],
    [-2.31, -1.62],
    [1.95, -1.62],
    [2.61, -1.02],
    [2.61, 1.29],
    [2.25, 1.62],
    [-2.22, 1.62],
    [-2.61, 1.19],
  ]

  model.extrude(
    base.map(([x, y]) => [x, y, 0.06]),
    [0, 0, 0.86],
    's',
  )
  model.extrude(
    base.map(([x, y]) => [x, y, 0.92]),
    [0, 0, 0.095],
    'gs',
  )
  for (const [x, y, w, d, height] of [
    [-2.04, -1.02, 1.39, 0.64, 0.44],
    [-0.12, -1.15, 1.24, 0.59, 0.61],
    [1.03, 0.15, 1.06, 0.52, 0.35],
    [-1.51, 0.42, 1.64, 0.57, 0.34],
  ]) {
    model.box(x, y, 1.015, w, d, height)
    model.extrude(
      [
        [x - 0.05, y - 0.045, 1.015 + height],
        [x - 0.05, y + d / 2, 1.19 + height],
        [x - 0.05, y + d + 0.045, 1.015 + height],
      ],
      [w + 0.1, 0, 0],
      'k',
    )
    for (let u = 0.12; u < w - 0.08; u += 0.28)
      model.box(x + u, y + d, 1.1, 0.12, 0.018, 0.14, 'g')
  }

  model.box(-2.22, -0.08, 1.018, 4.43, 0.19, 0.012, 's')
  for (const [x, y] of [
    [-1.9, 0.08],
    [-0.67, -1.18],
    [0.62, 0.66],
    [1.93, -0.71],
    [0.41, 0.97],
  ]) {
    model.cylZ(x, y, 1.018, 0.033, 0.14, 6)
    model.cylZ(x, y, 1.16, 0.12, 0.15, 6, 'gs')
  }

  model.box(-1.03, 1.64, 0.8, 2.06, 0.15, 0.21, 'k')
}

export function volunteerKit(piece: RoomPiece) {
  const kit = piece('volunteer-kit')

  for (const u of [-4.82, -1.9]) {
    for (const edge of [u, u + 2.62]) kit.box(edge, -0.58, 0, 0.11, 1.08, 1.76)

    for (const z of [0.16, 0.88, 1.65]) {
      kit.box(u, -0.58, z, 2.68, 1.08, 0.08)
      if (z > 1.4) continue

      for (const dx of [0.14, 1.45]) {
        kit.box(u + dx, -0.42, z + 0.08, 1.05, 0.78, 0.44, 's')
        kit.box(u + dx + 0.26, 0.37, z + 0.22, 0.5, 0.028, 0.13)
      }
    }
  }

  for (const x of [1.7, 4.8]) {
    kit.box(x - 0.16, -0.48, 0, 0.42, 0.84, 0.07, 'k')
    kit.box(x, -0.1, 0, 0.07, 0.07, 1.78)
  }

  kit.box(1.7, -0.1, 1.74, 3.17, 0.07, 0.07)
  for (let i = 0; i < 6; i++) {
    const x = 1.89 + i * 0.48

    kit.box(x, -0.08, 0.81, 0.37, 0.19, 0.75, i % 3 === 0 ? 's' : 'g')
    kit.box(x + 0.09, -0.02, 1.56, 0.18, 0.08, 0.18)
    kit.box(x + 0.04, 0.12, 1.12, 0.29, 0.022, 0.064)
  }
}

export function packingLine(piece: RoomPiece) {
  const packing = piece('packing-line')

  trestle(packing, -3.89, -0.63, 7.78, 1.26)
  for (const x of [-3.15, -1.84, -0.53]) {
    packing.box(x, -0.36, 0.78, 0.97, 0.7, 0.13, 's')
    packing.box(x + 0.1, -0.28, 0.91, 0.73, 0.51, 0.07)
  }

  for (const x of [1.25, 2.22, 3.19])
    packing.cylY(x, -0.49, 0.95, 0.17, 0.94, 10)

  for (const x of [-3.7, 2.89])
    packing.box(x, -0.48, 0.08, 0.76, 0.93, 0.48, 's')
}

export function referenceRanges(piece: RoomPiece) {
  const shelves = piece('reference-ranges')

  for (const y of [-1.68, 0.84]) {
    for (const x of [-4.53, -0.05, 4.47]) shelves.box(x, y, 0, 0.1, 0.67, 1.77)

    for (const z of [0.13, 0.66, 1.19, 1.72]) {
      shelves.box(-4.54, y, z, 9.11, 0.68, 0.065)
      if (z > 1.5) continue

      for (let i = 0; i < 20; i++) {
        if ((i + Math.round(z * 10)) % 7 === 1) continue

        shelves.box(
          -4.34 + i * 0.44,
          y + 0.09,
          z + 0.065,
          0.28 + 0.05 * (i % 2),
          0.48,
          0.37 - 0.05 * (i % 3),
          i % 4 ? 'n' : 'g',
        )
      }
    }
  }
}

export function reshelvingCart(piece: RoomPiece) {
  const cart = piece('reshelving-cart')

  for (const x of [-0.93, 0.88]) {
    for (const y of [-0.36, 0.33]) cart.cylZ(x, y, 0, 0.088, 0.145, 8, 'k')

    cart.box(x, -0.37, 0.145, 0.07, 0.8, 1.12)
  }

  for (const z of [0.24, 0.69]) {
    cart.box(-0.91, -0.38, z, 1.83, 0.81, 0.055)
    for (let i = 0; i < 7; i++)
      cart.box(
        -0.78 + i * 0.24,
        -0.29,
        z + 0.055,
        0.17,
        0.49,
        0.31,
        i % 3 ? 'g' : 'n',
      )
  }

  cart.box(0.87, -0.33, 1.23, 0.11, 0.72, 0.07, 'k')
}

export function audioAlcove(piece: RoomPiece, seat: RegisterSeat) {
  const bay = piece('audio-guide-alcove')

  bay.box(-2.66, -0.66, 0, 5.32, 0.14, 1.37, 's')
  for (const x of [-1.98, -0.14, 1.7]) {
    bay.box(x - 0.35, -0.49, 0.82, 0.75, 0.41, 0.16)
    bay.box(x - 0.25, -0.48, 1.04, 0.55, 0.07, 0.23, 'k')
    bay.cylY(x + 0.32, -0.43, 1.16, 0.14, 0.08, 10, 'g')
    bay.box(x - 0.33, 0.24, 0.12, 0.7, 0.63, 0.34)
    seat(x + 0.01, 0.51, -Math.PI / 2, 'listeningAudio')
  }
}
