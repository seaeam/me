import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { openBook } from '../../models/book'
import { chairFront } from '../../sim/activities/chair-motion'
import { classroomWalk } from '../../sim/activities/classroom-walk'
import type {
  LayoutContext,
  RoomLayout,
} from '../buildings/interior-layout-types'
import type {
  FurniturePart,
  PlanPoint,
  RoomRectangle,
  RoomSeat,
  RoomStation,
  ToWorld,
} from '../buildings/room-types'
import { board, bookcase, rack, screen, table } from './academic-furnishings'

type WorkshopContext = Pick<LayoutContext, 'bounds' | 'fits' | 'reserved'> & {
  add: (layout: RoomLayout, x: number, y: number, depth: number) => void
}

function chair(
  p: FurniturePart,
  x: number,
  y: number,
  facing: number,
  seats: RoomSeat[],
  tasks: RoomStation[],
  detail: string,
) {
  // The standing turn needs 0.47 m between the seat centre and tabletop.
  y -= Math.sign(Math.sin(facing)) * 0.24
  p.box(x - 0.24, y - 0.23, 0.4, 0.48, 0.46, 0.06)
  p.cylZ(x, y, 0, 0.08, 0.4, 8)
  p.cylZ(x, y, 0, 0.225, 0.05, 10, 'k')

  const sy = Math.sign(Math.sin(facing))

  p.box(x - 0.22, y - sy * 0.22 - 0.035, 0.46, 0.44, 0.07, 0.33, 'g')
  seats.push([x, y, facing, 0, 0.46])
  tasks.push({ deskTask: detail })
}

function deskGear(p: FurniturePart, use: string, x: number, y: number) {
  const z = 0.76

  switch (use) {
    case 'calibration':
      // A floating optical breadboard rests on four isolating feet.
      for (const dx of [-0.42, 0.42])
        for (const dy of [-0.24, 0.24])
          p.cylZ(x + dx, y + dy, z, 0.11, 0.13, 8, 'k')

      p.box(x - 0.64, y - 0.35, z + 0.13, 1.28, 0.7, 0.12, 'g')
      p.cylZ(x, y, z + 0.25, 0.3, 0.18, 16)
      p.cylZ(x, y, z + 0.43, 0.13, 0.21, 12, 'k')
      break
    case 'instruments':
    case 'circuits':
    case 'analysis':
    case 'research':
    case 'review':
      screen(p, x - 0.28, y - 0.21, z, 0.73)
      if (use === 'research' || use === 'review' || use === 'analysis') {
        screen(p, x + 0.49, y - 0.21, z, 0.66)
        p.box(x - 0.34, y + 0.2, z, 0.72, 0.24, 0.025, 'k')
        if (use === 'analysis') openBook(p, x + 0.53, y + 0.21, z)
      } else {
        p.box(x + 0.27, y - 0.15, z, 0.5, 0.41, 0.3)
        p.box(x + 0.31, y + 0.26, z + 0.1, 0.24, 0.02, 0.15, 'g')
        for (const dx of [0.59, 0.68])
          p.cylZ(x + dx, y + 0.16, z + 0.3, 0.035, 0.03, 8, 'k')

        if (use === 'circuits') {
          p.box(x - 0.34, y + 0.11, z, 0.55, 0.33, 0.045, 'g')
          for (const dx of [-0.22, 0, 0.16])
            p.box(x + dx, y + 0.18, z + 0.045, 0.08, 0.1, 0.045, 'k')
        }
      }

      break
    case 'fibre':
      for (const dx of [-0.38, 0.36]) {
        p.cylZ(x + dx, y, z, 0.29, 0.05, 12)
        p.cylZ(x + dx, y, z + 0.05, 0.23, 0.23, 12, 'g')
        p.cylZ(x + dx, y, z + 0.28, 0.29, 0.05, 12)
        p.cylZ(x + dx, y, z + 0.33, 0.075, 0.03, 8, 'k')
      }

      break
    case 'peripherals':
    case 'repair':
    case 'routing':
      p.box(x - 0.65, y - 0.33, z, 0.69, 0.5, 0.19, 'g')
      for (const dx of [-0.56, -0.43, -0.3, -0.17])
        p.box(x + dx, y + 0.17, z + 0.07, 0.087, 0.02, 0.06, 'k')

      if (use === 'repair') {
        p.box(x + 0.14, y - 0.35, z, 0.54, 0.52, 0.045)
        for (const dx of [0.22, 0.39, 0.54])
          p.box(x + dx, y - 0.18, z + 0.045, 0.09, 0.13, 0.05, 'k')
      } else if (use === 'routing') {
        for (const dx of [0.14, 0.38, 0.62])
          p.cylZ(x + dx, y + 0.05, z, 0.1, 0.12, 8, 'k')
      } else screen(p, x + 0.46, y - 0.16, z, 0.57)

      break
    case 'drafting':
      p.box(x - 0.82, y - 0.38, z, 1.64, 0.75, 0.035, 'g')
      p.box(x - 0.55, y - 0.24, z + 0.035, 1.02, 0.5, 0.022)
      p.box(x - 0.38, y + 0.21, z + 0.057, 0.82, 0.042, 0.021, 'k')
      break
    case 'control':
    case 'capture':
      screen(p, x - 0.34, y - 0.24, z, 0.75)
      p.box(x + 0.14, y - 0.23, z, 0.67, 0.51, 0.09, 'k')
      for (const dx of [0.23, 0.42, 0.61]) {
        p.box(x + dx, y - 0.16, z + 0.09, 0.028, 0.34, 0.014)
        p.box(
          x + dx - 0.035,
          y - 0.02 + dx * 0.13,
          z + 0.108,
          0.096,
          0.07,
          0.025,
          'g',
        )
      }

      break
    default:
      openBook(p, x, y, z)
  }
}

function workshop(use: string, w: number, d: number) {
  const p = new Part(),
    seats: RoomSeat[] = [],
    tasks: RoomStation[] = []

  const spans = (w - 2.35) / 2
  const left = -(spans / 2 + 0.82)
  const front = -d / 2 + 0.53

  const seat = (x: number, y: number, dir: number, task: string) =>
    chair(p, x, y, dir, seats, tasks, task)

  const away = -Math.PI / 2
  const banks = [left, -left]
  const parts: [string, Part][] = [['programme-' + use, p]]

  if (
    [
      'calibration',
      'instruments',
      'circuits',
      'routing',
      'fibre',
      'peripherals',
      'repair',
    ].includes(use)
  ) {
    const walls = new Part()

    parts.push(['instrument-bay-partitions', walls])
    // Short glazed side returns enclose the instrument area without a solid
    // wall across the cutaway. Each bank has a storage rail behind the bench.
    for (const [i, x] of banks.entries()) {
      const side = i ? w / 2 - 0.2 : -w / 2 + 0.1

      walls.box(side, -d / 2 + 0.12, 0, 0.1, d * 0.69, 0.58)
      for (const along of [0.15, d * 0.34, d * 0.67])
        walls.box(side, -d / 2 + along, 0.58, 0.1, 0.075, 0.97)

      walls.box(side, -d / 2 + 0.12, 1.48, 0.1, d * 0.69, 0.07)
      walls.box(x - spans / 2, -d / 2 + 0.09, 0, spans, 0.13, 1.14)
      if (use === 'calibration') {
        const unitX = x + spans * 0.28
        const y = front + 2.02

        screen(p, unitX, y - 0.2, 0.76, 0.69)
        p.box(unitX - 0.22, y + 0.19, 0.76, 0.46, 0.18, 0.026, 'k')
        for (const z of [0.11, 0.39, 0.67]) {
          p.box(x - spans * 0.43, y - 0.43, z, spans * 0.22, 0.79, 0.075)
          p.box(
            x - spans * 0.43,
            y + 0.3,
            z + 0.075,
            spans * 0.22,
            0.065,
            0.16,
            'g',
          )
        }
      }
    }
  }
  if (use === 'negotiation') {
    const observers = new Part()

    parts.push(['negotiation-observers', observers])
    for (const x of banks) {
      // Observers sit behind the two negotiating teams, outside their table.
      for (const dx of [-0.54, 0.54])
        chair(
          observers,
          x + dx,
          d / 2 - 0.51,
          away,
          seats,
          tasks,
          'listeningInClass',
        )
    }
  }

  // Each bank opens onto the central aisle. Side screens stop short of the
  // entrance so the last chair can be approached from the corridor.
  if (['reserves', 'archive', 'carrels'].includes(use)) {
    for (const x of banks) {
      if (use !== 'carrels')
        bookcase(p, x - spans / 2, front, spans, use === 'archive')

      for (const y of use === 'carrels'
        ? [front + 0.69, front + d * 0.43 + 0.59]
        : [front + 2]) {
        table(p, x, y, spans, 0.88)
        for (const side of [-1, 1]) {
          const u = x + side * spans * 0.23

          openBook(p, u, y, 0.76)
          seat(
            u,
            y + 0.75,
            away,
            use === 'archive' ? 'sortingFiles' : 'turningPages',
          )
        }

        if (use === 'carrels') {
          p.box(x - spans / 2, y - 0.48, 0.76, spans, 0.08, 0.64, 'g')
          for (const dx of [-spans / 2, 0, spans / 2 - 0.06])
            p.box(x + dx, y - 0.44, 0.76, 0.06, 0.87, 0.52)
        }
      }
    }
  } else if (['critique', 'gallery', 'drafting'].includes(use)) {
    for (const x of banks) {
      board(p, x, front, spans - 0.12)
      for (const side of [-1, 1])
        p.box(
          x + side * spans * 0.23 - 0.24,
          front + 0.088,
          1.04,
          0.48,
          0.025,
          0.65,
        )

      const y = front + 1.95

      table(p, x, y, spans, 0.94)
      if (use === 'gallery') {
        p.cylZ(x - 0.42, y, 0.76, 0.33, 0.41, 8, 'g')
        p.box(x + 0.16, y - 0.24, 0.76, 0.55, 0.48, 0.18)
        p.box(x + 0.22, y - 0.15, 0.94, 0.32, 0.31, 0.29, 'g')
      } else deskGear(p, use, x, y)

      seat(
        x,
        y + 0.8,
        away,
        use === 'drafting' ? 'mountingPrint' : 'viewingExhibit',
      )
    }
  } else if (
    ['coaching', 'conference', 'negotiation', 'research', 'review'].includes(
      use,
    )
  ) {
    for (const x of banks) {
      if (use === 'negotiation' || use === 'conference') {
        table(p, x, front + 0.17, spans * 0.86, 0.56, 0.8)
        screen(p, x, front + 0.08, 0.8, spans * 0.71)
      } else board(p, x, front, spans * 0.86)

      const y = front + 2.29

      table(p, x, y, spans, 1.14)
      deskGear(p, use, x, y)

      const spread = spans * 0.25

      for (const ox of [-spread, spread])
        for (const sign of [-1, 1])
          seat(
            x + ox,
            y + sign * 0.95,
            sign > 0 ? away : -away,
            use === 'negotiation'
              ? 'reviewingOutline'
              : use === 'research' || use === 'review'
                ? 'comparingModels'
                : 'discussingDiagram',
          )
    }
  } else if (
    use === 'advising' ||
    use === 'lectern' ||
    use === 'control' ||
    use === 'capture'
  ) {
    const [a, b] = banks

    if (use === 'advising') {
      table(p, a, front + 1.32, spans, 1.02)
      table(p, a - spans / 2 + 0.24, front + 2.35, 0.47, 1.04)
      screen(p, a, front + 1.16, 0.76, 0.9)
      board(p, b, front, spans - 0.3)
      for (const dx of [-spans * 0.25, spans * 0.25])
        seat(b + dx, front + 1.96, away, 'readingNotices')
    } else {
      const daisY = front + 0.49

      p.box(a - spans / 2, daisY - 0.51, 0, spans, 1.24, 0.15)
      board(p, a, front, spans * 0.88)
      p.box(a - 0.38, daisY - 0.12, 0.15, 0.76, 0.52, 0.8)
      p.box(a - 0.48, daisY - 0.22, 0.95, 0.96, 0.7, 0.07, 'g')

      const y = front + 2.05

      table(p, b, y, spans, 0.97)
      deskGear(p, use, b, y)
      seat(
        b,
        y + 0.83,
        away,
        use === 'lectern' ? 'reviewingOutline' : 'reviewingScreen',
      )
      if (use === 'capture') {
        for (const dx of [-0.25, 0.25])
          p.box(a + dx - 0.03, front + 2.41, 0, 0.06, 0.48, 1.23)

        p.box(a - 0.32, front + 2.46, 1.23, 0.64, 0.39, 0.41, 'k')
        p.box(a - 0.13, front + 2.34, 1.33, 0.26, 0.16, 0.19, 'g')
      }
    }
  } else {
    for (const [i, x] of banks.entries()) {
      if (use === 'routing' || use === 'fibre' || use === 'peripherals') {
        for (const off of [-0.79, 0.12])
          rack(p, x + off, front, use !== 'peripherals')
      } else if (!i || use === 'calibration') board(p, x, front, spans * 0.82)
      else bookcase(p, x - spans / 2, front, spans, true)

      const y = front + 2.02

      table(p, x, y, spans, 1)
      deskGear(p, use, x, y)
      seat(
        x,
        y + 0.82,
        away,
        use === 'fibre' || use === 'routing'
          ? 'checkingConnections'
          : use === 'analysis'
            ? 'checkingPrintout'
            : 'testingBoard',
      )
    }
  }

  return { parts, seats, tasks, berths: [] }
}

function placeWorkshop(
  use: string,
  target: PlanPoint,
  { bounds: b, fits, add, reserved }: WorkshopContext,
  compact = false,
) {
  const aimX = b.minX + (b.maxX - b.minX) * target[0]
  const aimY = b.minY + (b.maxY - b.minY) * target[1]

  for (const [w, d] of compact
    ? [[7.8, 5.7]]
    : [
        [13.2, 8.2],
        [10.4, 7.2],
        [7.8, 5.7],
      ]) {
    let best: RoomRectangle | undefined,
      nearest = Infinity

    for (let y = b.minY + d / 2 + 0.4; y < b.maxY - d / 2 - 0.3; y += 1.2)
      for (let x = b.minX + w / 2 + 0.4; x < b.maxX - w / 2 - 0.3; x += 1.2) {
        const distance = Math.hypot(x - aimX, y - aimY)

        if (distance >= nearest || !fits(x, y, w + 1.15, d + 1.45, 0.7))
          continue

        best = { x, y, w, d }
        nearest = distance
      }

    if (!best) continue

    add(workshop(use, w, d), best.x, best.y, d)
    reserved.push({ ...best, w: w + 1.15, d: d + 1.45 })

    return best
  }
}

// The secondary room supports the main activity in another wing. A smaller
// laboratory retains its separate teaching wing; the larger teaching blocks
// repeat the pair near different wings and keep their existing lecture rooms.
const companion: Partial<Record<string, string>> = {
  advising: 'reserves',
  lectern: 'capture',
  coaching: 'drafting',
  drafting: 'critique',
  carrels: 'reserves',
  reserves: 'carrels',
  calibration: 'instruments',
  instruments: 'analysis',
  research: 'review',
  repair: 'peripherals',
  peripherals: 'repair',
  routing: 'peripherals',
  capture: 'review',
  review: 'coaching',
  circuits: 'instruments',
  critique: 'gallery',
  gallery: 'drafting',
  conference: 'advising',
  archive: 'analysis',
  analysis: 'archive',
  negotiation: 'conference',
  control: 'lectern',
  fibre: 'routing',
}

export function placeTeachingWings(
  use: string,
  level: number,
  name: string,
  context: WorkshopContext,
) {
  const b = context.bounds

  if ((b.maxX - b.minX) * (b.maxY - b.minY) < 1000)
    return placeWorkshop(use, [0.5, 0.52], context, true)
  if (name === '长波楼')
    return placeWorkshop(use, [level % 2 ? 0.32 : 0.68, 0.5], context)

  const side = level % 2 ? 0.27 : 0.73
  const main = placeWorkshop(use, [side, 0.49], context)

  if (!main) return

  const other = companion[use] ?? use

  placeWorkshop(other, [1 - side, 0.26], context)
  placeWorkshop(use, [1 - side, 0.8], context)
  if (['第九教学楼', '第三教学楼', '第四教学楼', '第二教学楼'].includes(name))
    placeWorkshop(other, [side, 0.78], context)

  return main
}

// A student at the aisle end of each bank can rise, turn in front of the
// desk and enter the clear centre aisle without passing in front of a peer.
export function workshopClass(
  localSeats: RoomSeat[],
  worldSeats: RoomSeat[],
  room: { depth: number; world: ToWorld; bearing: number },
) {
  const byRow = new Map<string, number>()

  for (const [i, [x, y]] of localSeats.entries()) {
    const key = y + '/' + Math.sign(x),
      saved = byRow.get(key)

    if (saved === undefined || Math.abs(x) < Math.abs(localSeats[saved][0]))
      byRow.set(key, i)
  }

  const indices = [...byRow.values()]

  return {
    seats: indices.map((i) => worldSeats[i]),
    walk(
      index: number,
      schedule: ReturnType<
        typeof import('../../sim/activities/classroom-walk').classroomSchedule
      >,
      earliest: number,
      studySeat: boolean,
    ) {
      const seat = localSeats[indices[index]]

      const turns: PlanPoint[] = [
        [Math.sign(seat[0]) * 0.26, seat[1] + Math.sin(seat[2]) * chairFront],
      ]

      return classroomWalk(seat, turns, room, schedule, earliest, studySeat)
    },
  }
}
