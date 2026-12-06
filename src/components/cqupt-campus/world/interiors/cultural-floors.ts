import { standingVisit } from '../../sim/activities/indoor-task'
import type {
  FloorZones,
  IndoorActor,
} from '../buildings/interior-layout-types'
import {
  audioAlcove,
  campusDiorama,
  cloakroom,
  exhibitionSpine,
  fabrication,
  packingLine,
  paperForum,
  plotters,
  posterReception,
  soundConsole,
  volunteerKit,
  wallProblems,
} from './cultural-furnishings'

export function yuhonglianFloor(level: number, { zone, entrance }: FloorZones) {
  if (level === 1) {
    const primary = zone([0.79, 0.55], 16.4, 9.7, ({ furniture, walk }) => {
      furniture(exhibitionSpine, 0, -0.85)
      furniture(campusDiorama, -1.69, 1.3)
      furniture(audioAlcove, 3.86, 3.56)
      walk(
        [
          [-4.9, -1.52],
          [-0.54, -1.52],
        ],
        ['viewingExhibit', 'readingProgramme'],
      )
    })

    zone(
      [Math.max(0.23, entrance[0]), 0.6],
      12.5,
      8.55,
      ({ furniture, fitted, walk }) => {
        furniture(volunteerKit, 0, -3.24)
        fitted('signup', -3.1, 0.85)
        fitted('exhibition', 3.1, 0.85)
        walk(
          [
            [-1.29, -2.03],
            [1.12, -2.03],
          ],
          ['sortingProgrammes', 'checkingSupplies'],
        )
      },
      'volunteer-hub',
    )
    zone([0.49, 0.14], 7.9, 2.45, ({ furniture }) => furniture(posterReception))

    return primary
  }

  const primary = zone(
    [0.78, 0.51],
    16,
    9.85,
    ({ furniture, walk }) => {
      furniture(fabrication, 0, -0.66)
      furniture(packingLine, 0, 3.09)
      walk(
        [
          [-2.76, 1.34],
          [2.64, 1.34],
        ],
        ['mountingPrint', 'packingExhibit'],
      )
    },
    'production-studio',
  )

  zone(
    [0.2, 0.6],
    11,
    7.5,
    ({ fitted }) => {
      fitted('workshop', -2.45)
      fitted('mounting', 2.65)
    },
    'panel-workshop',
    -1,
  )
  zone([0.39, 0.9], 5.7, 4.3, ({ fitted }) => fitted('workshop'))

  return primary
}

export function yilunFloor(level: number, { zone }: FloorZones) {
  if (level === 1) {
    const primary = zone(
      [0.75, 0.78],
      16.9,
      8.8,
      ({ fitted, furniture }) => {
        furniture(wallProblems, 0, -3.38)
        fitted('tutorial', -4.2, 0.7)
        fitted('tutorial', 4.2, 0.7)
      },
      'tutorial-commons',
    )

    zone(
      [0.12, 0.3],
      9.4,
      8.7,
      ({ fitted }) => fitted('office'),
      'consultation-office',
    )
    zone([0.32, 0.78], 7.3, 5.6, ({ fitted }) => fitted('notice-foyer'))

    return primary
  }
  if (level === 2) {
    const primary = zone(
      [0.74, 0.76],
      18.1,
      9,
      ({ fitted, furniture, walk }) => {
        furniture(plotters, 0, -3.22)
        fitted('modelling', -5.25, 0.65)
        fitted('modelling', 5.25, 0.65)
        walk(
          [
            [-1.38, -1.91],
            [1.58, -1.91],
          ],
          ['checkingPrintout', 'plottingResults'],
        )
      },
      'modelling-studio',
    )

    zone(
      [0.13, 0.34],
      10.7,
      9.7,
      ({ fitted }) => fitted('tutorial'),
      'proof-room',
    )
    zone([0.28, 0.78], 8.4, 6.2, ({ fitted }) => fitted('office'))

    return primary
  }

  const primary = zone(
    [0.78, 0.76],
    16.8,
    9.65,
    ({ fitted, walk }) => {
      fitted('faculty-office', -4.1)
      fitted('faculty-office', 4.1)
      walk(
        [
          [-1.22, 2.61],
          [1.61, 2.61],
        ],
        ['checkingPrintout', 'reviewingSolution'],
      )
    },
    'faculty-suite',
  )

  zone(
    [0.12, 0.33],
    10.8,
    8.9,
    ({ fitted }) => fitted('tutorial'),
    'visiting-room',
  )
  zone([0.3, 0.78], 8.55, 6.55, ({ fitted }) => fitted('office'))

  return primary
}

export function academicAuditorium(
  level: number,
  { zone }: FloorZones,
  hall: ReturnType<typeof import('./lecture-hall').placeLectureHall>,
  players: IndoorActor[],
) {
  if (level === 1) {
    zone([0.77, 0.82], 9.4, 5.1, ({ furniture }) => {
      furniture(cloakroom, 0, -1.35)
      furniture(posterReception, 0, 1.32)
    })
    zone([0.8, 0.5], 5.7, 5.2, ({ fitted }) => fitted('auditorium-reception'))
    zone([0.14, 0.77], 5.5, 3.4, ({ fitted }) => fitted('auditorium-storage'))
    if (hall) {
      const [a, b, , d] = hall.corners

      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        wx = Math.hypot(dx, dy)

      const vx = d[0] - a[0],
        vy = d[1] - a[1],
        wy = Math.hypot(vx, vy)

      const onStage = (x: number, y: number): [number, number] => [
        a[0] + dx * (0.5 + x / wx) + (vx * y) / wy,
        a[1] + dy * (0.5 + x / wx) + (vy * y) / wy,
      ]

      const gaze = Math.atan2(vy, vx)

      players.push({
        ...standingVisit(
          [onStage(-1.86, 1.81), onStage(0.42, 1.81)],
          [gaze, gaze],
          ['presentingTalk', 'presentingTalk'],
          3,
          0.32,
        ),
        roomKind: 'auditorium',
        seatRank: 0.16,
      })
    }

    return hall?.reserved
  }
  if (level === 2) {
    const primary = zone(
      [0.28, 0.47],
      13.9,
      10.75,
      ({ furniture, walk }) => {
        furniture(paperForum)
        walk(
          [
            [-3.1, -3.53],
            [2.42, -3.53],
          ],
          ['presentingTalk', 'discussingPaper'],
        )
      },
      'seminar-suite',
    )

    zone(
      [0.78, 0.75],
      10.5,
      7.4,
      ({ fitted }) => fitted('auditorium-seminar'),
      'workshop-room',
      -1,
    )
    zone([0.56, 0.79], 5.3, 4.9, ({ fitted }) =>
      fitted('auditorium-discussion'),
    )

    return primary
  }

  const primary = zone(
    [0.3, 0.49],
    13.6,
    9.6,
    ({ furniture, fitted, walk }) => {
      furniture(soundConsole, 0, -2.86)
      fitted('auditorium-control', -2.63, 1.23)
      fitted('auditorium-control', 2.68, 1.23)
      walk(
        [
          [-1, -1.65],
          [1.55, -1.65],
        ],
        ['checkingAudioLevels', 'checkingAudioLevels'],
      )
    },
    'broadcast-booth',
  )

  zone(
    [0.78, 0.73],
    10.9,
    7.7,
    ({ fitted }) => fitted('auditorium-rehearsal'),
    'rehearsal-studio',
    -1,
  )
  zone([0.5, 0.81], 5.7, 4.2, ({ fitted }) => fitted('auditorium-storage'))

  return primary
}
