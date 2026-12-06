import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import { mealTray } from '../../models/meal-tray'
import type { RoomLayout } from '../buildings/interior-layout-types'
import type {
  DiningSpots,
  FurniturePart,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'

function planter(p: FurniturePart, x: number, y: number, length: number) {
  p.box(x, y, 0, length, 0.68, 0.58, 'k')
  for (let dx = 0.36; dx < length; dx += 0.62) {
    p.cylZ(x + dx, y + 0.34, 0.58, 0.23, 0.39 + 0.1 * Math.sin(dx), 6, 'gs')
    p.cylZ(x + dx + 0.16, y + 0.23, 0.58, 0.18, 0.27, 6, 'gs')
  }
}

export function marketSeating(type: string): RoomLayout {
  const part = new Part()
  const floor = new Part()
  const tables = new Part()
  const seats: RoomSeat[] = []
  const tasks: RoomStation[] = []
  const booth = type === 'market-booths'

  function seat(x: number, y: number, facing: number, height = 0.45) {
    seats.push([x, y, facing, 0, height])
    tasks.push({ deskTask: 'eatingMeal' })
    if (seats.length % 3 !== 0)
      mealTray(tables, x, y + Math.sin(facing) * 0.71, 0.76)
  }

  if (booth) {
    // Back-to-back banquettes share high upholstered dividers. Each end is open to the aisle.
    floor.box(-5.9, -4.68, 0, 11.8, 9.36, 0.025, 'g')
    for (const x of [-2.85, 2.85])
      for (const y of [-2.25, 2.25]) {
        dining(tables, { dine: [] }, x, y, 0, 3.48, 0)
        for (const sign of [-1, 1]) {
          const cy = y + sign * 1.03

          part.box(x - 1.82, cy - 0.31, 0.035, 3.64, 0.62, 0.41, 'k')
          part.box(x - 1.82, cy + sign * 0.31 - 0.055, 0.035, 3.64, 0.11, 1.08)
          for (const dx of [-0.97, 0, 0.97])
            seat(x + dx, cy, (-sign * Math.PI) / 2)
        }
      }

    for (const x of [-5.69, 3.43]) planter(part, x, -0.34, 2.26)
  } else {
    // Two refectory tables on either side of a central planting trough.
    floor.box(-6.15, -4.41, 0, 12.3, 8.82, 0.025)
    for (const [x, y] of [
      [-0.67, -2.17],
      [0.67, 2.17],
    ]) {
      const spots: DiningSpots = { dine: [] }

      dining(tables, spots, x, y, 0, 8.52, 12, 1.02)
      for (const { at, h } of spots.dine) seat(...at, h)

      for (const offset of [-3.39, 3.39]) {
        part.box(x + offset - 0.16, y - 0.29, 0, 0.32, 0.58, 0.7, 'k')
        part.cylZ(x + offset, y, 0.76, 0.11, 0.24, 8, 'g')
      }
    }

    planter(part, -2.08, -0.33, 4.16)
  }

  return {
    parts: [
      [type, part],
      ['market-terraces', floor],
      ['dining-tables', tables],
    ],
    seats,
    tasks,
    berths: [],
  }
}

export function stallAwning(piece: RoomPiece, kind: string) {
  const awning = piece(
    kind === 'drink-stall' ? 'beverage-island' : 'striped-awnings',
  )

  const pictogram = piece('stall-pictograms')

  if (kind === 'drink-stall') {
    // A hexagonal hanging crown reads as a freestanding island from above.
    awning.cylZ(0, -3.03, 2.46, 2.04, 0.17, 6, 'k')
    awning.cylZ(0, -3.03, 2.63, 1.62, 0.07, 6)
    for (const x of [-1.55, 1.55]) awning.box(x, -3.5, 0.94, 0.1, 0.1, 1.54)

    for (const side of [-1, 1])
      awning.box(side * 2.49 - 0.12, -4.28, 0, 0.24, 1.98, 0.94)

    pictogram.cylZ(0, -3.03, 2.7, 0.35, 0.44, 8)
    pictogram.box(0.12, -3.07, 3.14, 0.07, 0.07, 0.27, 'k')
  } else {
    const hot = kind === 'hot-food-stall'

    for (let i = 0; i < 8; i++) {
      const x = -2.72 + i * 0.68
      const tone = hot && i % 2 ? 'k' : hot ? 'n' : 'g'
      const lip = hot ? -2.42 : -2.76

      awning.extrude(
        [
          [x, -4.2, 2.59],
          [x + 0.68, -4.2, 2.59],
          [x + 0.68, lip, 2.23],
          [x, lip, 2.23],
        ],
        [0, 0, 0.1],
        tone,
      )
      awning.box(x, lip - 0.025, 2.07, 0.68, 0.07, 0.17, tone)
    }

    if (hot) {
      pictogram.cylZ(0, -3.75, 2.59, 0.39, 0.17, 10, 'k')
      for (const dx of [-0.2, 0, 0.2])
        pictogram.seg('line', W(dx, -3.75, 2.78), W(dx + 0.1, -3.75, 3.2))
    } else {
      for (const dx of [-0.27, 0.05])
        pictogram.box(dx, -3.89, 2.62, 0.26, 0.26, 0.24, 'g')
    }
  }
}

export function pavingSegment(length: number): RoomLayout {
  const p = new Part()

  for (const side of [-1, 1])
    p.box(-length / 2, side * 1.91, 0.012, length, 0.11, 0.008, 'g')

  p.seg('detail', W(-length / 2, -1.91, 0.022), W(-length / 2, 1.91, 0.022))

  return { parts: [['market-promenade', p]], seats: [], tasks: [], berths: [] }
}

// The lower shelf and open sides keep the pastry racks visible from the street.
export function bakeryIsland(): RoomLayout {
  const frame = new Part(),
    counter = new Part(),
    bread = new Part()

  frame.box(-4.76, -2.6, 0, 9.52, 5.2, 0.035, 'g')
  for (const x of [-4.42, 4.42])
    for (const y of [-2.22, 2.22])
      frame.box(x - 0.09, y - 0.09, 0, 0.18, 0.18, 2.68, 'k')

  for (const y of [-2.36, 2.2]) frame.box(-4.59, y, 2.52, 9.18, 0.16, 0.26, 'k')

  for (const x of [-4.57, 4.4]) frame.box(x, -2.34, 2.52, 0.17, 4.69, 0.26, 'k')

  // Slats shelter the rear ovens; the front opening shows the glass cases.
  for (let x = -4.3; x <= 4.4; x += 0.56)
    frame.box(x, -2.31, 2.78, 0.19, 1.8, 0.13)

  frame.box(-4.34, -2.23, 0.035, 5.25, 1.19, 1.93)
  for (let row = 0; row < 4; row++) {
    const z = 1.34 + row * 0.145

    frame.seg('detail', W(-4.34, -1.03, z), W(0.91, -1.03, z))
    for (let i = 0; i < 12; i++) {
      const x = -4.26 + i * 0.43 + (row % 2) * 0.215

      if (x < 0.9) frame.seg('detail', W(x, -1.03, z), W(x, -1.03, z + 0.145))
    }
  }

  for (const x of [-3.33, -1.61]) {
    frame.box(x - 0.68, -1.035, 0.69, 1.36, 0.08, 0.66, 'k')
    frame.box(x - 0.56, -0.95, 0.76, 1.12, 0.08, 0.43, 'g')
    frame.box(x - 0.61, -0.91, 0.68, 1.22, 0.21, 0.055)
  }

  counter.box(-4.52, 1.55, 0.035, 9.04, 0.76, 0.905)
  // The low till opens to the server. Bread shelves occupy only the two ends.
  counter.box(-0.33, 1.72, 0.94, 0.66, 0.32, 0.12, 'k')
  for (const side of [-1, 1]) {
    const cx = side * 2.64

    counter.box(cx - 1.61, 1.55, 0.94, 3.22, 0.76, 0.09, 'k')
    counter.box(cx - 1.6, 2.25, 1.03, 3.2, 0.045, 0.61, 'g')
    counter.box(cx - 1.6, 1.55, 1.62, 3.2, 0.75, 0.045, 'g')
    for (const dx of [-1.58, 1.56])
      counter.box(cx + dx, 1.55, 1.03, 0.04, 0.72, 0.59)

    for (const level of [1.06, 1.32]) {
      bread.box(cx - 1.48, 1.6, level - 0.035, 2.96, 0.54, 0.035)
      for (let n = 0; n < 5; n++) {
        const x = cx - 1.2 + n * 0.6

        bread.cylZ(x, 1.87, level, 0.165, 0.13, side === 1 ? 6 : 10, 'n')
        for (const dx of [-0.065, 0.045])
          bread.seg(
            'detail',
            W(x + dx, 1.79, level + 0.132),
            W(x + dx + 0.025, 1.95, level + 0.132),
          )
      }
    }
  }

  frame.box(2.07, -2.2, 0.035, 2.33, 0.94, 0.78)
  for (const x of [2.17, 4.2])
    for (const y of [-2.07, -1.42])
      frame.box(x, y, 0.81, 0.065, 0.065, 1.31, 'k')

  for (const z of [0.94, 1.42, 1.9]) {
    bread.box(2.12, -2.14, z, 2.23, 0.84, 0.055)
    for (let i = 0; i < 5; i++)
      bread.cylZ(2.35 + i * 0.43, -1.72, z + 0.055, 0.145, 0.16, 8)
  }

  return {
    parts: [
      ['bakery-island', frame],
      ['serving-counter', counter],
      ['bread-display', bread],
    ],
    seats: [],
    tasks: [],
    berths: [],
  }
}

export function cafeSeating(window: boolean): RoomLayout {
  const furniture = new Part(),
    settings = new Part(),
    seats: RoomSeat[] = []

  if (window) {
    furniture.box(-5.65, -0.88, 0.7, 11.3, 0.88, 0.075)
    for (const x of [-5.22, -1.77, 1.77, 5.22])
      furniture.box(x - 0.085, -0.81, 0, 0.17, 0.69, 0.7, 'k')

    for (const x of [-4.65, -2.78, -0.92, 0.92, 2.78, 4.65]) {
      furniture.cylZ(x, 0.46, 0, 0.27, 0.075, 12, 'k')
      furniture.cylZ(x, 0.46, 0.07, 0.065, 0.38, 10)
      furniture.cylZ(x, 0.46, 0.4, 0.29, 0.08, 16, 'k')
      seats.push([x, 0.46, -Math.PI / 2, 0, 0.48])
      if (x > 0) mealTray(settings, x, -0.32, 0.775)
    }
  } else {
    for (const [x, y] of [
      [-3.15, -0.8],
      [0.1, 0.89],
      [3.15, -0.8],
    ]) {
      furniture.cylZ(x, y, 0, 0.39, 0.07, 14, 'k')
      furniture.cylZ(x, y, 0.07, 0.082, 0.64, 12)
      furniture.cylZ(x, y, 0.71, 0.75, 0.065, 22)
      for (const side of [-1, 1]) {
        const sy = y + side * 0.97

        furniture.box(x - 0.23, sy - 0.23, 0, 0.46, 0.46, 0.45)
        furniture.box(
          x - 0.23,
          sy + side * 0.23 - 0.035,
          0.45,
          0.46,
          0.07,
          0.39,
          'g',
        )
        seats.push([x, sy, (-side * Math.PI) / 2, 0, 0.45])
      }

      settings.cylZ(x + 0.19, y, 0.775, 0.1, 0.14, 9, 'g')
    }
  }

  return {
    parts: [
      [window ? 'window-dining-counter' : 'cafe-tables', furniture],
      ['cafe-table-settings', settings],
    ],
    seats,
    tasks: seats.map(() => ({ deskTask: 'eatingMeal' })),
    berths: [],
  }
}

// A raised blade sign and street-facing display distinguish the three counters.
export function marketFront(piece: RoomPiece, kind: string) {
  const sign = piece('market-menu-boards')

  sign.box(-2.37, -2.89, 0.94, 0.08, 0.2, 1.5, 'k')
  sign.box(-2.39, -2.76, 1.66, 0.115, 0.91, 0.77)

  const strokes =
    kind === 'hot-food-stall'
      ? [
          [0, 0, 8, 0],
          [4, 0, 3, 2],
          [0.7, 2, 7.3, 2],
          [0.7, 2, 0.7, 8],
          [7.3, 2, 7.3, 8],
          [0.7, 8, 7.3, 8],
          [2.8, 2, 2.8, 8],
          [5.3, 2, 5.3, 8],
          [2.8, 4, 5.3, 4],
          [2.8, 6, 5.3, 6],
        ]
      : kind === 'chilled-stall'
        ? [
            [1, 0, 7, 0],
            [1, 0, 1, 4],
            [7, 0, 7, 4],
            [1, 4, 7, 4],
            [4, 0, 4, 8],
            [1, 2, 7, 2],
            [0, 5.3, 8, 5.3],
            [3.7, 5.5, 0.3, 8],
            [4.3, 5.5, 7.7, 8],
          ]
        : [
            [0, 1.2, 8, 1.2],
            [2, 0, 2, 2.3],
            [6, 0, 6, 2.3],
            [4, 2, 1, 4.5],
            [4, 2, 7, 4.5],
            [1.3, 5.4, 6.7, 5.4],
            [4, 4.4, 4, 8],
            [2.7, 6.1, 1, 8],
            [5.3, 6.1, 7, 8],
          ]

  for (const [x, y, u, v] of strokes)
    for (const side of [-1, 1]) {
      const edge = side > 0 ? -2.272 : -2.394

      sign.seg(
        'line',
        W(edge, -2.29 + side * (x - 4) * 0.083, 2.34 - y * 0.075),
        W(edge, -2.29 + side * (u - 4) * 0.083, 2.34 - v * 0.075),
      )
    }

  if (kind === 'hot-food-stall') {
    const steam = piece('steamer-display')

    for (const x of [-0.52, 0.14]) {
      for (let i = 0; i < (x < 0 ? 3 : 2); i++) {
        steam.cylZ(x, -2.46, 0.94 + i * 0.125, 0.29, 0.112, 16)
        steam.cylZ(x, -2.46, 1.037 + i * 0.125, 0.298, 0.016, 16, 'k')
      }

      steam.cylZ(x, -2.46, x < 0 ? 1.315 : 1.19, 0.255, 0.03, 16)
    }
  } else if (kind === 'chilled-stall') {
    const cold = piece('cold-deli-case')

    cold.box(-0.91, -2.72, 0.94, 1.43, 0.61, 0.07)
    cold.box(-0.91, -2.18, 1.01, 1.43, 0.045, 0.32, 'g')
    cold.box(-0.91, -2.69, 1.31, 1.43, 0.56, 0.04, 'g')
    for (const x of [-0.64, -0.19, 0.23]) {
      cold.box(x - 0.17, -2.66, 1.03, 0.35, 0.38, 0.055, 'k')
      for (const dy of [-0.085, 0.085])
        cold.cylZ(x, -2.45 + dy, 1.085, 0.083, 0.04, 8)
    }
  } else {
    const drinks = piece('drinks-display')

    for (const x of [-0.58, -0.16, 0.25]) {
      drinks.cylZ(x, -2.47, 0.94, 0.15, 0.42, 12, 'g')
      drinks.cylZ(x, -2.47, 1.36, 0.154, 0.04, 12)
      drinks.box(x - 0.026, -2.36, 1.04, 0.052, 0.18, 0.05, 'k')
    }
  }
}
