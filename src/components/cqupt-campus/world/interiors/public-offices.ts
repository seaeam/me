import { openBook } from '../../models/book'
import type { StudyDesk } from '../buildings/interior-layout-types'
import type {
  FurniturePart,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'

function binders(p: FurniturePart, x: number, y: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const dx = x + i * 0.16

    p.box(dx, y, z, 0.13, 0.34, 0.45, i % 3 ? 'n' : 'g')
    p.box(dx + 0.025, y + 0.34, z + 0.24, 0.078, 0.015, 0.12)
  }
}

function monitor(
  p: FurniturePart,
  x: number,
  y: number,
  height: number,
  width = 0.73,
) {
  p.box(x - 0.18, y - 0.12, height, 0.36, 0.24, 0.035, 'k')
  p.box(x - 0.055, y - 0.035, height + 0.035, 0.11, 0.07, 0.16)
  p.box(x - width / 2, y - 0.03, height + 0.17, width, 0.08, 0.48, 'k')
  p.box(
    x - width / 2 + 0.033,
    y + 0.051,
    height + 0.205,
    width - 0.066,
    0.012,
    0.393,
    'g',
  )
}

function board(p: FurniturePart) {
  for (const x of [-1.54, 1.54]) {
    p.box(x - 0.045, -1.82, 0, 0.09, 0.54, 0.065, 'k')
    p.box(x - 0.035, -1.59, 0.06, 0.07, 0.07, 1.88)
  }

  p.box(-1.63, -1.62, 0.88, 3.26, 0.1, 1.13)
  p.box(-1.68, -1.61, 0.84, 3.36, 0.2, 0.055, 'k')
}

function station(
  desk: StudyDesk,
  p: FurniturePart,
  seats: RoomSeat[],
  tasks: RoomStation[],
  task: string,
  x = 0,
  y = 0.23,
) {
  desk(p, x, y)
  seats.push([x, y + 0.8, -Math.PI / 2, 0, 0.47])
  tasks.push({ deskTask: task })
}

export function publicOfficeBay(
  kind: string,
  piece: RoomPiece,
  desk: StudyDesk,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  if (kind === 'mounting') {
    const bench = piece('mounting-bench')

    station(desk, bench, seats, tasks, 'mountingPrint')
    bench.box(-0.54, -0.07, 0.8, 1.08, 0.51, 0.018, 'g')
    for (const x of [-0.54, 0.48])
      bench.box(x, -0.04, 0.82, 0.05, 0.4, 0.025, 'k')

    bench.box(-0.4, 0.08, 0.824, 0.83, 0.021, 0.013)
    for (const x of [-0.83, -0.18, 0.47]) {
      bench.box(x, -1.99, 0, 0.09, 0.62, 0.08)
      bench.box(x, -1.72, 0.07, 0.09, 0.09, 1.48)
    }

    for (const z of [0.19, 1.29]) bench.box(-0.82, -1.67, z, 1.35, 0.06, 0.07)
  } else if (kind === 'modelling') {
    const lab = piece('model-lab')

    station(desk, lab, seats, tasks, 'comparingModels', 0, 0.3)
    for (const x of [-0.38, 0.38]) monitor(lab, x, 0.02, 0.8, 0.62)

    const display = piece('model-grids')

    board(display)
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        const height = 0.033 + 0.055 * ((i + j * 2) % 4)

        display.box(
          -1.33 + i * 0.44,
          -1.51,
          1.07 + j * 0.22,
          0.28,
          0.03,
          height,
          'g',
        )
      }
    }

    tasks[0].trip = {
      stops: [
        [-1.28, 1.38],
        [-1.28, -0.75],
        [0, -0.75],
      ],
      facing: -Math.PI / 2,
      task: 'explainingModel',
    }
  } else if (kind === 'faculty-office') {
    const deskSet = piece('faculty-consultation')

    station(desk, deskSet, seats, tasks, 'reviewingSolution', -0.15, 0.17)

    const spine = openBook(deskSet, -0.2, 0.36, 0.8)

    tasks[0].spine = spine
    deskSet.box(0.26, -0.12, 0.8, 0.32, 0.23, 0.032, 'g')
    deskSet.box(-0.41, -0.71, 0, 0.45, 0.44, 0.44)
    deskSet.box(-0.41, -0.74, 0.44, 0.45, 0.08, 0.34)
    seats.push([-0.18, -0.47, Math.PI / 2, 0, 0.44])
    tasks.push({ deskTask: 'discussingDiagram' })

    const files = piece('faculty-files')

    for (const z of [0.15, 0.79, 1.42])
      files.box(-1.96, -2, z, 2.36, 0.44, 0.065)

    for (const x of [-1.97, 0.33]) files.box(x, -2, 0, 0.07, 0.46, 1.51)

    binders(files, -1.8, -1.93, 0.22, 9)
    binders(files, -1.7, -1.93, 0.86, 7)
  } else if (kind === 'records') {
    const files = piece('records-shelves')

    for (const x of [-1.9, -0.1]) {
      for (const dx of [0, 1.5]) files.box(x + dx, -1.97, 0, 0.07, 0.49, 1.75)

      for (const z of [0.1, 0.67, 1.24]) {
        files.box(x, -1.97, z, 1.55, 0.49, 0.07)
        binders(files, x + 0.14, -1.92, z + 0.07, 8)
      }
    }

    station(desk, piece('document-check'), seats, tasks, 'checkingPrintout')
    tasks[0].trip = {
      stops: [
        [-1.28, 1.32],
        [-1.28, -0.85],
        [-0.92, -0.85],
      ],
      facing: -Math.PI / 2,
      task: 'filingRecords',
    }
  } else if (kind === 'project-office') {
    const panel = piece('project-review-board')

    board(panel)
    for (let i = 0; i < 3; i++) {
      panel.box(-1.39 + i * 0.94, -1.509, 1.72, 0.82, 0.018, 0.11, 'g')
      for (let j = 0; j <= i; j++)
        panel.box(-1.31 + i * 0.94, -1.51, 1.5 - 0.17 * j, 0.58, 0.025, 0.1)
    }

    const deskSet = piece('project-desk')

    station(desk, deskSet, seats, tasks, 'markingProjectPlan')
    deskSet.box(-0.53, -0.065, 0.8, 1.06, 0.46, 0.018, 'g')
    tasks[0].trip = {
      stops: [
        [-1.19, 1.34],
        [-1.19, -0.83],
        [0.24, -0.83],
      ],
      facing: -Math.PI / 2,
      task: 'checkingMilestones',
    }
  } else if (kind === 'device-intake') {
    const counter = piece('device-intake-counter')

    station(desk, counter, seats, tasks, 'loggingEquipment')
    counter.box(-0.59, -0.05, 0.8, 0.56, 0.35, 0.034, 'k')
    counter.box(-0.59, -0.062, 0.834, 0.56, 0.034, 0.34, 'k')
    counter.box(-0.56, -0.027, 0.865, 0.5, 0.008, 0.27, 'g')
    counter.box(0.18, 0.007, 0.8, 0.29, 0.39, 0.025)

    const cart = piece('equipment-cart')

    for (const x of [-1.86, -1.05])
      for (const y of [-1.55, -1.14]) {
        cart.cylZ(x, y, 0, 0.07, 0.13, 8, 'k')
        cart.box(x - 0.026, y - 0.026, 0.13, 0.052, 0.052, 0.83)
      }

    for (const z of [0.22, 0.71]) cart.box(-1.92, -1.61, z, 0.93, 0.53, 0.045)

    for (const z of [0.265, 0.325, 0.385])
      cart.box(-1.78, -1.55, z, 0.57, 0.37, 0.056, 'k')
  } else if (kind === 'it-service') {
    const bench = piece('it-service-bench')

    station(desk, bench, seats, tasks, 'testingConnection')

    const screens = piece('diagnostic-monitors')

    for (const x of [-0.39, 0.37]) monitor(screens, x, -0.06, 0.8, 0.65)

    bench.box(-0.45, 0.27, 0.8, 0.86, 0.19, 0.025, 'k')

    const rack = piece('network-test-rack')

    rack.box(1.12, -1.68, 0, 0.78, 0.65, 1.38, 'k')
    for (let i = 0; i < 4; i++) {
      const z = 0.28 + i * 0.22

      rack.box(1.18, -1.023, z, 0.65, 0.04, 0.13)
      for (let j = 0; j < 6; j++)
        rack.box(1.22 + 0.086 * j, -0.98, z + 0.045, 0.056, 0.02, 0.035, 'g')
    }

    tasks[0].trip = {
      stops: [
        [1.02, 1.27],
        [1.55, 0.52],
        [1.55, -0.39],
      ],
      facing: -Math.PI / 2,
      task: 'checkingPatchPanel',
    }
  }
}

export const officeBayKinds = new Set([
  'mounting',
  'modelling',
  'faculty-office',
  'records',
  'project-office',
  'it-service',
  'device-intake',
])
