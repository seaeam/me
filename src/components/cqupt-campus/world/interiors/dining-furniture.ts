import { openBook } from '../../models/book'
import type { VisitorPlan } from '../buildings/interior-layout-types'
import type {
  FurniturePart,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'

export function table(
  p: FurniturePart,
  x: number,
  y: number,
  width: number,
  depth: number,
  height = 0.76,
) {
  p.box(x - width / 2, y - depth / 2, height - 0.08, width, depth, 0.08)
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      p.box(
        x + sx * (width / 2 - 0.16) - 0.045,
        y + sy * (depth / 2 - 0.14) - 0.045,
        0,
        0.09,
        0.09,
        height - 0.08,
      )
}

export function seat(
  p: FurniturePart,
  x: number,
  y: number,
  facing: number,
  seats: RoomSeat[],
  task: RoomStation,
  tasks: RoomStation[],
) {
  p.box(x - 0.24, y - 0.23, 0.39, 0.48, 0.46, 0.06)
  p.cylZ(x, y, 0, 0.071, 0.4, 8, 'k')
  p.cylZ(x, y, 0, 0.22, 0.04, 8, 'k')
  seats.push([x, y, facing, 0, 0.45])
  tasks.push(task)
}

// Each set occupies a complete 8.5 m bay, including the approach from the
// dining aisle. The tables on either side leave the central route open.

export function diningProgramme(
  use: string,
  piece: RoomPiece,
  seats: RoomSeat[],
  tasks: RoomStation[],
): VisitorPlan | void {
  const p = piece('programme-' + use)

  const sit = (x: number, y: number, h: number, task: string) =>
    seat(p, x, y, h, seats, { deskTask: task }, tasks)

  const canister = (x: number, y: number, z: number, r = 0.14) => {
    p.cylZ(x, y, z, r, 0.27, 10)
    p.cylZ(x, y, z + 0.27, r + 0.012, 0.032, 10, 'g')
  }

  const banks = [-2.05, 2.05]

  if (use === 'coffee') {
    const back = piece('cafe-backbar')

    for (const [i, x] of banks.entries()) {
      back.box(x - 1.52, -1.94, 0, 3.04, 0.43, 0.9)
      for (const dx of [-1.52, 1.45])
        back.box(x + dx, -1.96, 0.9, 0.07, 0.47, 1.25)

      for (const z of [1.38, 1.98]) {
        back.box(x - 1.51, -1.98, z, 3.02, 0.45, 0.055)
        for (let dx = -1.23; dx < 1.27; dx += 0.36) {
          if (i) back.box(x + dx - 0.1, -1.88, z + 0.055, 0.21, 0.24, 0.31, 'g')
          else back.cylZ(x + dx, -1.75, z + 0.055, 0.085, 0.15, 9)
        }
      }

      // A deep panel at the end of the counter and a glass-fronted case
      // distinguish the bar from the dining-hall serving windows.
      back.box(x + (i ? 1.42 : -1.51), -1.92, 0, 0.09, 1.79, 0.92)
      back.box(x - 1.5, -0.18, 0, 3, 0.075, 0.88)
    }
  }
  if (use === 'reading' || use === 'lounge') {
    for (const x of banks) {
      if (use === 'lounge') {
        p.box(x - 1.45, -1.42, 0.14, 2.9, 0.7, 0.31, 'g')
        p.box(x - 1.45, -1.43, 0.45, 2.9, 0.16, 0.54)
        for (const dx of [-1.45, 1.31])
          p.box(x + dx, -1.36, 0.33, 0.14, 0.62, 0.29)

        table(p, x, -0.07, 1.85, 0.74, 0.55)
        for (const dx of [-0.64, 0.64]) {
          seats.push([x + dx, -0.99, Math.PI / 2, 0, 0.45])
          tasks.push({ deskTask: 'readingNotes' })
        }
      } else {
        for (const z of [0.16, 0.61, 1.06]) {
          p.box(x - 1.32, -1.72, z, 2.64, 0.39, 0.055)
          for (let dx = -1.19; dx < 1.14; dx += 0.21)
            p.box(x + dx, -1.69, z + 0.055, 0.15, 0.28, 0.27, 'g')
        }

        for (const dx of [-1.32, 1.25])
          p.box(x + dx, -1.74, 0, 0.065, 0.43, 1.42)

        table(p, x, 0.28, 2.42, 0.94)
        for (const dx of [-0.61, 0.61]) {
          openBook(p, x + dx, 0.27, 0.76)
          sit(x + dx, 1.08, -Math.PI / 2, 'readingNotes')
        }
      }
    }

    return
  }

  for (const [i, x] of banks.entries()) {
    table(p, x, -0.62, 3.05, 1, 0.9)
    if (use === 'coffee') {
      if (!i) {
        p.box(x - 0.75, -0.94, 0.9, 1.5, 0.58, 0.2, 'k')
        p.box(x - 0.74, -0.94, 1.1, 1.48, 0.21, 0.46, 'g')
        p.box(x - 0.74, -0.94, 1.54, 1.48, 0.52, 0.1)
        for (const dx of [-0.42, 0.42]) {
          p.cylZ(x + dx, -0.56, 1.39, 0.075, 0.17, 8, 'k')
          p.cylZ(x + dx, -0.53, 1.1, 0.11, 0.17, 10)
        }
      } else {
        for (const dx of [-0.8, -0.37, 0.06]) canister(x + dx, -0.62, 0.9)

        p.box(x + 0.39, -1.02, 0.9, 0.86, 0.79, 0.47, 'g')
        p.box(x + 0.38, -1.02, 1.37, 0.88, 0.8, 0.05)
      }
    } else if (use === 'takeaway' || use === 'clearing') {
      if (!i) {
        for (const z of [0.92, 1.36, 1.8]) {
          p.box(x - 1.34, -1.08, z, 2.68, 0.88, 0.06)
          for (const dx of [-0.82, 0, 0.82]) {
            p.box(
              x + dx - 0.24,
              -0.87,
              z + 0.06,
              0.48,
              0.41,
              0.115,
              use === 'takeaway' ? 'n' : 'g',
            )
            if (use === 'clearing')
              p.cylZ(x + dx, -0.64, z + 0.175, 0.15, 0.044, 10)
          }
        }

        for (const dx of [-1.32, 1.26])
          p.box(x + dx, -1.04, 0.9, 0.065, 0.72, 1)
      } else if (use === 'takeaway') {
        for (const dx of [-0.77, -0.12, 0.53]) {
          p.box(x + dx - 0.2, -0.82, 0.9, 0.4, 0.31, 0.47)
          p.box(x + dx - 0.11, -0.73, 1.37, 0.22, 0.04, 0.12, 'k')
        }
      } else {
        for (const dx of [-0.9, 0, 0.9]) {
          p.box(x + dx - 0.36, -1.03, 0, 0.72, 0.82, 0.9)
          p.cylZ(x + dx, -0.61, 0.9, 0.23, 0.022, 12, 'k')
        }
      }
    } else if (use === 'noodle' || use === 'sharing') {
      if (use === 'sharing' && !i) {
        for (const dx of [-0.78, 0.5]) {
          p.cylZ(x + dx, -0.61, 0.9, 0.29, 0.55, 14)
          p.cylZ(x + dx, -0.61, 1.45, 0.31, 0.06, 14, 'k')
          p.box(x + dx - 0.045, -0.33, 1.08, 0.09, 0.17, 0.06)
        }
      } else
        for (const dx of [-0.91, -0.3, 0.32, 0.94]) {
          p.cylZ(x + dx, -0.62, 0.9, 0.243, 0.17, 14, 'g')
          p.cylZ(x + dx, -0.62, 1.07, 0.25, 0.023, 14)
          p.cylZ(x + dx, -0.62, 1.093, 0.19, 0.01, 14, 'k')
          if (use === 'noodle')
            p.box(x + dx + 0.05, -0.65, 1.105, 0.24, 0.035, 0.035)
        }
    } else {
      // Ingredient trays and a mirror on uprights complement the existing
      // teaching hob. This display faces the audience, away from the burners.
      if (i) {
        for (const dx of [-1.25, 1.19])
          p.box(x + dx, -1.09, 0.9, 0.07, 0.08, 1.39)

        p.box(x - 1.29, -1.1, 1.77, 2.58, 0.09, 0.65, 'g')
      }

      for (const dx of [-0.85, 0, 0.85]) {
        p.box(x + dx - 0.32, -0.92, 0.9, 0.64, 0.54, 0.12)
        for (const oy of [-0.75, -0.54])
          for (const ox of [-0.14, 0.14])
            p.cylZ(x + dx + ox, oy, 1.02, 0.086, 0.12, 8, 'g')
      }
    }
  }

  const actions: Record<string, string[]> = {
    coffee: ['orderingAtStall', 'collectingMeal'],
    takeaway: ['collectingMeal', 'packingTakeaway'],
    clearing: ['returningTray', 'sortingCutlery'],
    noodle: ['choosingCutlery', 'addingSeasoning'],
    sharing: ['pouringDrink', 'choosingCutlery'],
    demonstration: ['preparingIngredients', 'demonstratingCooking'],
  }

  return {
    points: [
      [-2.05, 0.32],
      [2.05, 0.32],
    ],
    actions: actions[use],
    kind: use === 'demonstration' ? 'diningStaff' : 'student',
  }
}
