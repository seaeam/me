import type { Bounds } from '../../kernel/footprint'
import { standingVisit } from '../../sim/activities/indoor-task'
import type { AddParts, Fits } from '../buildings/interior-layout-types'
import type { PlanPoint, RoomRectangle, ToWorld } from '../buildings/room-types'
import { academicFittings } from './academic-furnishings'

// Model dimensions, room arrangements and commons are estimates. The named
// studios, computer labs, conference rooms and teaching equipment override
// this plan at their recorded levels in roomInterior.
const lecture = ['class', 'class', 'paired-class']
const tutorial = ['paired-class', 'class', 'paired-class']
const seminar = ['team-seminar', 'paired-class', 'team-seminar']
const studio = ['paired-class', 'paired-class', 'class']
const teachingOffice = ['office', 'case-office', 'office']
const research = ['lab', 'case-office', 'lab']

const floors: Partial<Record<string, [number, number, string[], string][]>> = {
  第九教学楼: [
    [15.6, 9.8, lecture, 'timetable-displays'],
    [13.5, 9.1, lecture, 'projection-console'],
    [10.8, 8.3, tutorial, 'peer-tables'],
    [11.6, 7.6, studio, 'writing-stations'],
    [9.6, 8.7, tutorial, 'quiet-desks'],
    [10.2, 7.2, studio, 'course-reserves'],
  ],
  第八教学楼: [
    [10.8, 8.9, studio, 'pinup-walls'],
    [12.4, 8.55, studio, 'portfolio-racks'],
    [12.4, 8.55, lecture, 'media-lockers'],
    [13.8, 8.1, lecture, 'projection-console'],
    [11.2, 7.4, seminar, 'peer-tables'],
    [9.7, 8.3, studio, 'pinup-walls'],
    [9.1, 7.2, tutorial, 'quiet-desks'],
  ],
  第二教学楼: [
    [11.7, 8.1, lecture, 'course-reserves'],
    [8.9, 7.2, studio, 'quiet-desks'],
    [10.4, 7.8, tutorial, 'writing-stations'],
  ],
  第三教学楼: [
    [12.4, 8.55, lecture, 'writing-stations'],
    [10.1, 8.1, tutorial, 'course-reserves'],
    [9.8, 7.2, studio, 'peer-tables'],
    [13.2, 8.8, lecture, 'projection-console'],
    [9.1, 6.9, tutorial, 'quiet-desks'],
  ],
  第四教学楼: [
    [12.4, 8.55, lecture, 'projection-console'],
    [10.6, 7.6, tutorial, 'peer-tables'],
    [12.4, 8.55, tutorial, 'timetable-displays'],
    [9.2, 7.1, studio, 'writing-stations'],
  ],
  第五教学楼: [
    [12.4, 8.55, tutorial, 'peer-tables'],
    [9.3, 7.2, seminar, 'writing-stations'],
    [10.4, 8.1, studio, 'pinup-walls'],
    [11.4, 7.5, seminar, 'peer-tables'],
    [9.8, 8.5, tutorial, 'course-reserves'],
  ],
  长波楼: [
    [9.3, 6.9, ['paired-class', 'lab', 'lab'], 'sensor-turntable'],
    [8.2, 7.1, ['office', 'paired-class', 'case-office'], 'project-files'],
    [8.9, 6.4, ['office', 'paired-class', 'lab'], 'reference-bench'],
  ],
  经济管理学院: [
    [6.9, 5.3, teachingOffice, 'visitor-desk'],
    [5.4, 4.9, teachingOffice, 'project-files'],
    [6.4, 5.8, teachingOffice, 'reference-bench'],
    [7.4, 5.6, teachingOffice, 'peer-tables'],
    [8.6, 6.3, teachingOffice, 'presentation-boards'],
    [7.8, 6.7, teachingOffice, 'course-reserves'],
  ],
  通信学院和逸夫楼: [
    [8.9, 5.6, research, 'forum-check-in'],
    [6.8, 5.2, research, 'presentation-boards'],
    [8.2, 6.4, research, 'patch-racks'],
    [7.5, 5.9, research, 'reference-bench'],
  ],
}

export function academicFloor(name: string, level: number) {
  const plan = floors[name]?.[level - 1]

  if (!plan) return

  const [width, depth, rooms, commons] = plan

  return { width, depth, rooms, commons }
}

// Fit the open bay beside the entry or a landing without filling the passage
// in front of it. Its occupied rectangle includes 1.25 m of walking space.
export function academicCommons(
  kind: string,
  bounds: Bounds,
  fits: Fits,
  entry: PlanPoint,
  level: number,
  addParts: AddParts,
  reserved: RoomRectangle[],
) {
  const w = 6.3,
    d = 4.75

  const target =
    level === 1
      ? entry
      : [
          bounds.minX + (bounds.maxX - bounds.minX) * (level % 2 ? 0.7 : 0.3),
          (bounds.maxY + bounds.minY) / 2,
        ]

  let best,
    distance = Infinity

  for (
    let y = bounds.minY + d / 2 + 0.35;
    y < bounds.maxY - d / 2 - 0.25;
    y += 1.1
  )
    for (
      let x = bounds.minX + w / 2 + 0.35;
      x < bounds.maxX - w / 2 - 0.25;
      x += 1.1
    ) {
      const s = Math.hypot(target[0] - x, target[1] - y)

      if (s >= distance || !fits(x, y, w, d, 0.6)) continue

      best = { x, y, w, d }
      distance = s
    }

  if (!best) return

  addParts(academicFittings(kind), best.x, best.y)
  reserved.push(best)

  return best
}

// The stops lie along the working side of the furnishings. Both are in the
// reserved bay; the through aisle behind the user remains free.
export function academicVisitor(
  kind: string,
  bay: RoomRectangle | undefined,
  point: ToWorld,
  bearing: number,
) {
  if (!bay) return

  const plans: Partial<Record<string, [string, string, PlanPoint[]]>> = {
    'sensor-turntable': [
      'testingBoard',
      'reviewingScreen',
      [
        [-1.57, 0.1],
        [1.53, 0.1],
      ],
    ],
    'reference-bench': [
      'readingNotes',
      'typingNotes',
      [
        [-1.57, 0.1],
        [1.53, 0.1],
      ],
    ],
    'project-files': [
      'sortingFiles',
      'readingNotes',
      [
        [1.52, -0.52],
        [1.52, 1.22],
        [-1.45, 1.22],
      ],
    ],
    'pinup-walls': [
      'viewingExhibit',
      'viewingExhibit',
      [
        [-1.57, -0.65],
        [1.53, -0.65],
      ],
    ],
    'patch-racks': [
      'checkingConnections',
      'testingBoard',
      [
        [-1.57, -0.16],
        [1.53, 0.1],
      ],
    ],
    'presentation-boards': [
      'reviewingOutline',
      'reviewingScreen',
      [
        [-1.57, -0.66],
        [-0.48, 0.93],
        [1.53, 0.93],
      ],
    ],
    'portfolio-racks': [
      'viewingExhibit',
      'viewingExhibit',
      [
        [-1.57, -0.02],
        [1.53, -0.02],
      ],
    ],
  }

  const plan = plans[kind]

  if (!plan) return

  const [start, end, stops] = plan

  return standingVisit(
    stops.map(([x, y]) => point(bay.x + x, bay.y + y)),
    [bearing - Math.PI / 2, bearing - Math.PI / 2],
    [start, end],
  )
}
