import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import type { Bounds } from '../../kernel/footprint'
import { openBook } from '../../models/book'
import type {
  AddRoom,
  Fits,
  MakeRoom,
  StudyDesk,
} from '../buildings/interior-layout-types'
import type {
  PlanPoint,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'
import { diningChairOffset } from '../buildings/visit-room'

// Position the few staffed or displayed bays around the whole hall; the
// remaining candidates are walking space between exhibits, desks and doors.
export function arrangePublicHall(
  bounds: Bounds,
  fits: Fits,
  door: PlanPoint,
  layouts: string[],
  furnish: MakeRoom,
  add: AddRoom,
) {
  const w = 5.4
  const d = 4.8
  const bays = []

  for (
    let y = bounds.minY + d / 2 + 0.35;
    y < bounds.maxY - d / 2;
    y += d + 1.5
  )
    for (
      let x = bounds.minX + w / 2 + 0.35;
      x < bounds.maxX - w / 2;
      x += w + 1.2
    )
      if (fits(x, y, w, d)) bays.push({ x, y })

  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y)

  const entry = { x: door[0], y: door[1] }
  const chosen: { x: number; y: number }[] = []

  for (const layout of layouts) {
    if (!bays.length) break

    const score = (p: { x: number; y: number }) =>
      chosen.length
        ? Math.min(...chosen.map((other) => distance(p, other)))
        : -distance(p, entry)

    const best = bays.reduce((a, b) => (score(a) > score(b) ? a : b))

    chosen.push(best)
    bays.splice(bays.indexOf(best), 1)
    add(furnish(layout, w, d), best.x, best.y, best.y > entry.y ? 1 : -1)
  }
}

export function exhibitionBay(
  piece: RoomPiece,
  desk: StudyDesk,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const panels = piece('exhibit-panels')
  const table = piece('programme-table')

  for (const x of [-1.48, 0.08]) {
    for (const foot of [x, x + 1.24]) {
      panels.box(foot, -1.84, 0, 0.08, 0.59, 0.075)
      panels.box(foot, -1.57, 0.075, 0.08, 0.08, 1.67)
    }

    panels.box(x, -1.57, 0.64, 1.32, 0.075, 1.11)
    panels.box(x + 0.12, -1.49, 1.49, 1.07, 0.018, 0.1, 'k')
    panels.box(x + 0.12, -1.49, 0.82, 0.56, 0.018, 0.52, 'g')
    for (const z of [0.89, 1.01, 1.13, 1.25])
      panels.box(x + 0.78, -1.49, z, 0.4, 0.018, 0.032, 'k')
  }

  const cases = piece('exhibit-cases')

  cases.box(1.71, -0.99, 0, 0.46, 1.52, 0.69)
  cases.box(1.69, -1.02, 0.69, 0.5, 1.58, 0.07, 'k')
  for (const y of [-0.89, -0.43, 0.03]) {
    cases.box(1.74, y, 0.76, 0.37, 0.27, 0.026, 'g')
    cases.box(1.76, y + 0.29, 0.76, 0.22, 0.065, 0.02)
  }

  cases.box(1.7, -0.99, 0.92, 0.48, 1.52, 0.027, 'g')
  desk(table, 0.24, 0.3)

  const spine = openBook(table, 0.24, 0.48, 0.8)

  seats.push([0.24, 1.1, -Math.PI / 2, 0, 0.47])
  tasks.push({
    deskTask: 'readingProgramme',
    spine,
    trip: {
      stops: [
        [-0.98, 0.82],
        [-0.98, -0.92],
        [-0.77, -0.92],
      ],
      facing: -Math.PI / 2,
      task: 'viewingExhibit',
    },
  })
}

export function tutorialBay(
  piece: RoomPiece,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const table = piece('consultation-table')
  const chairs = { dine: [] }

  dining(table, chairs, 0, 0.22, 0, 2.7, 4, diningChairOffset)
  for (const { at, h } of chairs.dine) {
    const y = 0.22 + Math.sign(at[1] - 0.22) * 0.29

    openBook(table, at[0], y, 0.76)
    seats.push([...at, h, 0])
    tasks.push({ deskTask: 'discussingDiagram' })
  }

  const board = piece('graph-board')

  for (const x of [-1.64, 1.54]) {
    board.box(x, -2.17, 0, 0.1, 0.48, 0.07)
    board.box(x + 0.02, -1.99, 0.07, 0.06, 0.08, 1.97)
  }

  board.box(-1.68, -2.02, 0.91, 3.35, 0.08, 1.2)
  board.box(-1.7, -1.99, 0.87, 3.39, 0.19, 0.045, 'k')

  const point = (x: number, z: number) => W(x, -1.934, z)

  const nodes: PlanPoint[] = [
    [-1.16, 1.52],
    [-0.54, 1.91],
    [0.25, 1.74],
    [0.98, 1.37],
    [-0.13, 1.15],
  ]

  for (const [i, j] of [
    [0, 1],
    [0, 4],
    [1, 2],
    [2, 3],
    [2, 4],
    [3, 4],
  ])
    board.seg('line', point(...nodes[i]), point(...nodes[j]))

  for (const [x, z] of nodes) board.cylY(x, -1.935, z, 0.056, 0.02, 8, 'k')

  const [x, y] = seats[0]

  tasks[0].trip = {
    stops: [
      [-1.78, y + 0.28],
      [-1.78, -1.38],
      [x, -1.38],
    ],
    facing: -Math.PI / 2,
    task: 'drawingGraph',
  }
}

export function serviceWindow(
  piece: RoomPiece,
  desk: StudyDesk,
  seats: RoomSeat[],
  tasks: RoomStation[],
  signup: boolean,
) {
  const forms = piece(signup ? 'event-signup' : 'forms-desk')
  const window = piece(signup ? 'programme-supplies' : 'service-window')

  desk(forms, -0.5, 0.51)
  forms.box(-0.7, 0.46, 0.8, 0.36, 0.25, 0.014)
  forms.cylZ(-0.95, 0.27, 0.8, 0.057, 0.1, 8, 'k')
  seats.push([-0.5, 1.31, -Math.PI / 2, 0, 0.47])

  window.box(-1.66, -2.17, 0.84, 3.29, 0.74, 0.08)
  for (const x of [-1.54, 1.44]) window.box(x, -2.09, 0, 0.09, 0.6, 0.84)

  if (signup) {
    for (const x of [-1.15, -0.65, 0.35]) {
      window.box(x, -1.98, 0.92, 0.42, 0.3, 0.065)
      window.box(x + 0.04, -1.97, 0.985, 0.38, 0.27, 0.02, 'g')
    }

    window.box(0.96, -2.06, 0.92, 0.4, 0.3, 0.31)
  } else {
    window.box(0.46, -2.01, 0.92, 0.33, 0.22, 0.035, 'k')
    window.box(0.59, -1.98, 0.955, 0.07, 0.1, 0.17)
    window.box(0.28, -1.98, 1.12, 0.69, 0.07, 0.38, 'g')
    window.box(-1.24, -1.88, 0.92, 0.52, 0.38, 0.045, 'k')
  }

  tasks.push({
    deskTask: signup ? 'signingUp' : 'fillingForm',
    trip: {
      stops: [
        [-1.64, 1.03],
        [-1.64, -0.85],
        [-0.9, -0.85],
      ],
      facing: -Math.PI / 2,
      task: signup ? 'sortingProgrammes' : 'submittingForm',
    },
  })
}

export function exhibitWorkshop(
  piece: RoomPiece,
  desk: StudyDesk,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const supplies = piece('panel-storage')

  for (const x of [-1.73, 1.62]) {
    supplies.box(x, -2.19, 0, 0.1, 0.9, 0.09)
    supplies.box(x, -2.13, 0.09, 0.1, 0.09, 1.56)
  }

  for (const z of [0.14, 1.24]) supplies.box(-1.74, -2.15, z, 3.46, 0.1, 0.1)

  for (const [i, x] of [-1.5, -0.66, 0.28].entries())
    supplies.extrude(
      [
        [x, -1.53, 0.1],
        [x + 0.83, -1.53, 0.1],
        [x + 0.83, -2.01, 1.48 + 0.12 * i],
        [x, -2.01, 1.48 + 0.12 * i],
      ],
      [0, 0.036, 0],
      i % 2 ? 'g' : 'n',
    )

  const table = piece('poster-worktable')

  desk(table, 0, 0.32)
  table.box(-0.49, -0.03, 0.8, 0.93, 0.48, 0.017)
  for (const x of [-0.42, -0.22]) table.box(x, 0, 0.817, 0.16, 0.15, 0.01, 'g')

  seats.push([0, 1.12, -Math.PI / 2, 0, 0.47])
  tasks.push({
    deskTask: 'preparingExhibit',
    trip: {
      stops: [
        [-1.15, 0.84],
        [-1.15, -0.93],
        [-0.6, -0.93],
      ],
      facing: -Math.PI / 2,
      task: 'selectingPanel',
    },
  })
}
