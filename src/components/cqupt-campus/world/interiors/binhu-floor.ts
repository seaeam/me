import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import type { Bounds } from '../../kernel/footprint'
import { openBook } from '../../models/book'
import { mealTray } from '../../models/meal-tray'
import type {
  AddRoom,
  Fits,
  RoomLayout,
} from '../buildings/interior-layout-types'
import type {
  FurniturePart,
  RoomRectangle,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'
import { seat, table } from './dining-furniture'

// One lateral cross-aisle serves both dining wings on 2F. The long study desks
// upstairs run along the opposite axis, with an uninterrupted route between them.
export function binhuAisle(b: Bounds, level: number) {
  const w = b.maxX - b.minX,
    d = b.maxY - b.minY

  return level === 2
    ? { x: (b.minX + b.maxX) / 2, y: b.minY + d * 0.48, w, d: 2.6 }
    : { x: b.minX + w * 0.48, y: (b.minY + b.maxY) / 2, w: 2.7, d }
}

function bench(
  p: FurniturePart,
  x: number,
  y: number,
  width: number,
  sign: number,
  seats: RoomSeat[],
  tasks: RoomStation[],
  detail: string,
) {
  p.box(x - width / 2, y - 0.31, 0.13, width, 0.62, 0.31, 'g')
  p.box(x - width / 2, y + sign * 0.24 - 0.06, 0.44, width, 0.12, 0.5)
  for (let dx = -width / 2 + 0.77; dx < width / 2 - 0.22; dx += 1.62) {
    seats.push([x + dx, y, (-sign * Math.PI) / 2, 0, 0.44])
    tasks.push({ deskTask: detail })
  }
}

function diningBay(windowSide: boolean): RoomLayout {
  const p = new Part(),
    seats: RoomSeat[] = [],
    tasks: RoomStation[] = []

  if (windowSide) {
    // The three table tops have independent bases beside an eight-metre bench.
    bench(p, 0, -1.4, 8.65, -1, seats, tasks, 'eatingMeal')
    for (const x of [-2.92, 0, 2.92]) {
      table(p, x, -0.53, 2.43, 0.93)
      for (const dx of [-0.62, 0.62]) {
        seat(
          p,
          x + dx,
          0.35,
          -Math.PI / 2,
          seats,
          { deskTask: 'eatingMeal' },
          tasks,
        )
        mealTray(p, x + dx, -0.43, 0.76)
      }
    }
  } else {
    // Two face-to-face sofa islands, each with its own round café table.
    for (const x of [-2.37, 2.37]) {
      for (const sign of [-1, 1])
        bench(p, x, sign * 1.22, 3.31, sign, seats, tasks, 'eatingMeal')

      p.cylZ(x, 0, 0.66, 0.78, 0.08, 16)
      p.cylZ(x, 0, 0, 0.19, 0.66, 10)
      mealTray(p, x, 0, 0.74)
    }
  }

  return {
    parts: [['lakeside-' + (windowSide ? 'window-booths' : 'sofa-islands'), p]],
    seats,
    tasks,
    berths: [],
  }
}

function studyBook(p: FurniturePart, x: number, y: number, facing: number) {
  const spread = new Part()
  const spine = openBook(spread, 0, 0, 0.76)

  p.put(spread, x, y, facing + Math.PI / 2)

  return [x, y, spine[2]] satisfies [number, number, number]
}

function studyBay(quiet: boolean, dining = false): RoomLayout {
  const p = new Part(),
    seats: RoomSeat[] = [],
    tasks: RoomStation[] = []

  if (quiet) {
    // Side-facing reading desks are broken into individual carrels.
    for (const sign of [-1, 1]) {
      const x = sign * 1.57

      for (const y of [-2.72, -0.92, 0.88, 2.68]) {
        table(p, x, y, 0.9, 1.7)
        p.box(x + sign * 0.4 - 0.042, y - 0.86, 0.76, 0.084, 1.72, 0.66, 'g')
        p.box(x - 0.45, y - 0.86, 0.76, 0.9, 0.075, 0.55)

        const face = sign > 0 ? 0 : Math.PI
        const spine = studyBook(p, x, y, face)

        seat(
          p,
          x - sign * 0.81,
          y,
          face,
          seats,
          { deskTask: 'turningPages', spine },
          tasks,
        )
      }
    }
  } else {
    // The power rail divides a single long worktop; the two outer aisles
    // stay clear behind the students, who face one another across the table.
    table(p, 0, 0, 1.42, 8.38)
    p.box(-0.055, -4.18, 0.76, 0.11, 8.36, 0.095, 'g')
    for (const y of [-3.18, -1.06, 1.06, 3.18])
      for (const sign of [-1, 1]) {
        const x = sign * 1.06,
          face = sign < 0 ? 0 : Math.PI

        const task = dining
          ? { deskTask: 'eatingMeal' }
          : {
              deskTask: 'turningPages',
              spine: studyBook(p, sign * 0.39, y, face),
            }

        if (dining) mealTray(p, sign * 0.39, y, 0.76)

        seat(p, x, y, face, seats, task, tasks)
      }
  }

  return {
    parts: [
      [
        'lakeside-' +
          (quiet
            ? 'reading-carrels'
            : dining
              ? 'refectory-tables'
              : 'communal-desks'),
        p,
      ],
    ],
    seats,
    tasks,
    berths: [],
  }
}

export function furnishBinhuFloor(
  level: number,
  b: Bounds,
  fits: Fits,
  inside: (x: number, y: number) => boolean,
  add: AddRoom,
  reserved: RoomRectangle[],
) {
  const dining = level === 2
  const [w, d] = dining ? [9.7, 4.9] : [5.5, 9.4]

  const options = dining
    ? [diningBay(false), diningBay(true)]
    : [studyBay(false), studyBay(true), studyBay(false, true)]

  for (let y = b.minY + d / 2 + 0.75; y < b.maxY - d / 2 - 0.55; y += 1.05) {
    let left = b.minX,
      right = b.maxX

    while (left < right && !inside(left, y)) left += 0.45
    while (right > left && !inside(right, y)) right -= 0.45
    for (let x = left + w / 2 + 0.7; x < right - w / 2 - 0.3; x += 1.05) {
      // Keep a metre behind each bank as well as the main through aisle.
      if (!fits(x, y, w + 1.1, d + 1.1, 0.75)) continue

      const across = (x - left) / (right - left)
      const edge = dining ? across > 0.52 : across < 0.48
      const byServing = !dining && y < b.minY + (b.maxY - b.minY) * 0.49

      add(options[byServing ? 2 : Number(edge)], x, y)
      reserved.push({ x, y, w: w + 1.1, d: d + 1.1 })
    }
  }
}
