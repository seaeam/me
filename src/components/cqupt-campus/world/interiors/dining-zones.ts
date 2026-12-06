import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { floorProgramme } from '../../data/floor-programmes'
import type { CampusBuilding } from '../../kernel/model-types'
import { openBook } from '../../models/book'
import { mealTray } from '../../models/meal-tray'
import { standingVisit } from '../../sim/activities/indoor-task'
import type {
  DiningZone,
  LayoutContext,
  RoomLayout,
  VisitorPlan,
} from '../buildings/interior-layout-types'
import type {
  PlanPoint,
  RoomPiece,
  RoomSeat,
  RoomStation,
} from '../buildings/room-types'
import { diningProgramme, seat, table } from './dining-furniture'

function banquettes(piece: RoomPiece, seats: RoomSeat[], tasks: RoomStation[]) {
  const bench = piece('dining-banquettes')
  const tables = piece('dining-tables')

  // Three short tables face one continuous bench. Their free ends open onto the aisle.
  bench.box(-3.65, -1.49, 0, 7.3, 0.61, 0.44, 'g')
  bench.box(-3.65, -1.5, 0.44, 7.3, 0.14, 0.58)
  for (const x of [-2.3, 0, 2.3]) {
    table(tables, x, -0.38, 1.48, 0.77)
    seats.push([x, -1.14, Math.PI / 2, 0, 0.44])
    tasks.push({ deskTask: 'eatingMeal' })
    seat(bench, x, 0.43, -Math.PI / 2, seats, { deskTask: 'eatingMeal' }, tasks)
    mealTray(tables, x, -0.24, 0.76)
  }
}

function studyCounter(
  piece: RoomPiece,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const bar = piece('study-counter')

  table(bar, 0, -0.48, 7.2, 1.03)
  bar.box(-3.6, -1, 0.76, 7.2, 0.12, 0.13, 'g')
  for (const x of [-2.58, -0.86, 0.86, 2.58]) {
    bar.box(x - 0.12, -0.936, 0.81, 0.24, 0.016, 0.06, 'k')

    const spine = openBook(bar, x, -0.38, 0.76)

    seat(
      bar,
      x,
      0.45,
      -Math.PI / 2,
      seats,
      { deskTask: 'turningPages', spine },
      tasks,
    )
  }
}

function roundTables(
  piece: RoomPiece,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  const tables = piece('family-round-tables')

  for (const cx of [-2.12, 2.12]) {
    tables.cylZ(cx, 0, 0.7, 0.98, 0.07, 18)
    tables.cylZ(cx, 0, 0, 0.2, 0.7, 10, 'k')
    tables.cylZ(cx, 0, 0.77, 0.34, 0.04, 12, 'g')
    for (const h of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      const x = cx + Math.cos(h) * 1.3
      const y = Math.sin(h) * 1.3

      seat(tables, x, y, h + Math.PI, seats, { deskTask: 'eatingMeal' }, tasks)
      mealTray(tables, cx + Math.cos(h) * 0.63, Math.sin(h) * 0.63, 0.77)
    }
  }
}

function condiments(piece: RoomPiece): VisitorPlan {
  const station = piece('meal-condiments')

  table(station, 0, -0.88, 3.5, 0.78, 0.91)
  for (const x of [0, 0.6, 1.18]) {
    station.cylZ(x, -0.88, 0.91, 0.17, 0.18, 10)
    station.cylZ(x, -0.88, 1.09, 0.126, 0.014, 10, 'k')
    station.box(x + 0.03, -0.86, 1.11, 0.18, 0.024, 0.024)
  }

  // Utensils are collected at the left end, away from the ladles over the bowls.
  for (const x of [-1.26, -0.85]) {
    station.cylZ(x, -0.88, 0.91, 0.12, 0.21, 10, 'k')
    for (const dx of [-0.05, 0, 0.05])
      station.cylZ(x + dx, -0.88, 1.12, 0.012, 0.1, 5)
  }

  return {
    points: [
      [-1.18, -0.09],
      [1.18, -0.09],
    ],
    actions: ['choosingCutlery', 'addingSeasoning'],
  }
}

function cookingClass(
  piece: RoomPiece,
  seats: RoomSeat[],
  tasks: RoomStation[],
): VisitorPlan {
  const hob = piece('teaching-hob')

  table(hob, 0.88, -0.95, 3.4, 0.85, 0.94)
  for (const x of [0.18, 1.52]) {
    hob.cylZ(x, -0.95, 0.94, 0.31, 0.04, 12, 'k')
    hob.cylZ(x, -0.95, 0.98, 0.24, 0.16, 12)
    hob.box(x + 0.22, -0.985, 1.07, 0.35, 0.065, 0.055, 'k')
  }

  const prep = piece('demo-prep-table')

  table(prep, -2.4, -0.95, 1.7, 0.85, 0.94)
  prep.box(-3.04, -1.16, 0.94, 0.83, 0.44, 0.033, 'g')
  prep.cylZ(-1.98, -0.96, 0.94, 0.19, 0.13, 10)
  // A pair of audience benches faces the worktop across a continuous demonstration aisle.
  for (const x of [-1.74, 1.74]) {
    prep.box(x - 1.18, 1.12, 0, 2.36, 0.48, 0.44)
    for (const dx of [-0.58, 0.58]) {
      seats.push([x + dx, 1.36, -Math.PI / 2, 0, 0.44])
      tasks.push({ deskTask: 'watchingCooking' })
    }
  }

  return {
    points: [
      [-2.48, -0.08],
      [0.88, -0.08],
    ],
    actions: ['preparingIngredients', 'demonstratingCooking'],
    kind: 'diningStaff',
  }
}

function produceMarket(piece: RoomPiece): VisitorPlan {
  const displays = piece('produce-displays')

  for (const x of [-2, 1.8]) {
    table(displays, x, -0.64, 2.15, 1.05, 0.73)
    for (const dx of [-0.48, 0.48]) {
      displays.box(x + dx - 0.41, -1.12, 0.73, 0.82, 0.87, 0.12)
      for (const ox of [-0.23, 0, 0.23])
        for (const oy of [-0.24, 0, 0.24])
          displays.cylZ(
            x + dx + ox,
            -0.69 + oy,
            0.85,
            0.084,
            0.1,
            7,
            dx < 0 ? 'gs' : 'g',
          )
    }
  }

  return {
    points: [
      [-2, 0.24],
      [1.8, 0.24],
    ],
    actions: ['selectingProduce', 'checkingProduce'],
  }
}

const zones: Partial<
  Record<string, Partial<Record<number, [DiningZone, PlanPoint[]]>>>
> = {
  滨湖餐厅: {
    2: [banquettes, [[0.25, 0.45]]],
    3: [studyCounter, [[0.2, 0.46]]],
  },
  莘莘美食城: { 1: [produceMarket, [[0.56, 0.48]]] },
  大学城食堂: {
    2: [
      condiments,
      [
        [0.4, 0.52],
        [0.73, 0.53],
      ],
    ],
    3: [
      roundTables,
      [
        [0.3, 0.5],
        [0.63, 0.47],
        [0.79, 0.6],
      ],
    ],
  },
  中心食堂: { 2: [cookingClass, [[0.42, 0.62]]] },
}

// Keep the distinctive seating or service area together, with a full aisle
// around it. The ordinary dining rows subsequently fit only in the remaining space.
export function placeDiningZones(
  place: CampusBuilding,
  level: number,
  {
    bounds,
    fits,
    add,
    toWorld,
    angle,
    reserved,
    people,
    shopFront,
  }: Pick<
    LayoutContext,
    'bounds' | 'fits' | 'add' | 'toWorld' | 'reserved' | 'people'
  > & { angle: number; shopFront?: PlanPoint },
) {
  const zone = zones[place.name ?? '']?.[level]
  const programme = floorProgramme(place.name, level)

  if (!zone && !programme) return

  const areas: { build: DiningZone; target: PlanPoint; featured?: boolean }[] =
    []

  if (zone) {
    const [build, targets] = zone

    for (const target of targets) areas.push({ build, target })
  }

  const use = programme?.[0]

  if (use)
    areas.push({
      build: (...args) => diningProgramme(use, ...args),
      target: [0.63, 0.45],
      featured: true,
    })

  let featured

  const w = 8.5,
    d = 5

  for (const {
    build,
    target: [u, v],
    featured: isFeatured,
  } of areas) {
    const [aimX, aimY] = (build === produceMarket && shopFront) || [
      bounds.minX + u * (bounds.maxX - bounds.minX),
      bounds.minY + v * (bounds.maxY - bounds.minY),
    ]

    let nearest

    for (let y = bounds.minY + d / 2; y < bounds.maxY - d / 2; y += 1.2)
      for (let x = bounds.minX + w / 2; x < bounds.maxX - w / 2; x += 1.2) {
        const distance = Math.hypot(x - aimX, y - aimY)

        if ((!nearest || distance < nearest.distance) && fits(x, y, w, d, 1))
          nearest = { x, y, w, d, distance }
      }

    if (!nearest) continue
    if (isFeatured) featured = nearest

    const { x, y } = nearest,
      parts = new Map<string, Part>(),
      seats: RoomSeat[] = [],
      tasks: RoomStation[] = []

    function piece(name: string) {
      const existing = parts.get(name)

      if (existing) return existing

      const next = new Part()

      parts.set(name, next)

      return next
    }

    const visitor = build(piece, seats, tasks)

    add({ parts, seats, tasks, berths: [] }, x, y)
    if (visitor) {
      const points = visitor.points.map(([u, v]) => toWorld(x + u, y + v))
      const facing = angle - Math.PI / 2

      people.push({
        ...standingVisit(points, [facing, facing], visitor.actions),
        kind: visitor.kind ?? 'student',
        roomKind:
          level === 1 && place.groundFloorUse === 'shop' ? 'shop' : 'lunch',
        seatRank: 0.18,
      })
    }

    reserved.push(nearest)
  }

  return featured
}

// The intermediate floor has long noodle-hall tables with condiment baskets.
// The upper family dining room spaces pairs of round tables farther apart.
// The demonstration floor seats small groups around tasting platters.
export function diningRoomRows(name: string, level: number) {
  const university = name === '大学城食堂'

  if (!(
    (university && (level === 2 || level === 3)) ||
    (name === '中心食堂' && level === 2)
  ))
    return

  const p = new Part(),
    seats: RoomSeat[] = [],
    tasks: RoomStation[] = []

  const round = university && level === 3
  const w = round ? 8.6 : university ? 6.2 : 4.7
  const d = round ? 4.8 : 3.8

  const model = round
    ? 'round-supper-sets'
    : university
      ? 'noodle-hall-tables'
      : 'tasting-tables'

  if (round) roundTables(() => p, seats, tasks)
  else {
    const xs = university ? [-1.98, -0.66, 0.66, 1.98] : [-1.18, 0, 1.18]

    table(p, 0, 0, w - 0.72, university ? 1.04 : 1.26)
    for (const sign of [-1, 1])
      for (const x of xs) {
        seat(
          p,
          x,
          sign * 1.14,
          (-sign * Math.PI) / 2,
          seats,
          { deskTask: 'eatingMeal' },
          tasks,
        )
        if (university) {
          p.cylZ(x, sign * 0.33, 0.76, 0.145, 0.12, 10)
          p.cylZ(x, sign * 0.33, 0.88, 0.128, 0.012, 10, 'g')
        } else mealTray(p, x, sign * 0.4, 0.76)
      }

    if (university) {
      p.box(-0.31, -0.12, 0.76, 0.62, 0.24, 0.07, 'g')
      for (const dx of [-0.16, 0.16]) p.cylZ(dx, 0, 0.83, 0.07, 0.14, 8)
    } else
      for (const dx of [-0.76, 0.76]) p.cylZ(dx, 0, 0.76, 0.21, 0.055, 12, 'g')
  }

  const layout: RoomLayout = {
    parts: [[model, p]],
    seats,
    tasks,
    berths: [],
    tableLight: { kind: 'dining', y: 0, length: w - 0.72 },
  }

  return {
    layout,
    w,
    d,
    dx: w + (round ? 2.15 : 1.48),
    dy: d + (round ? 1.8 : 1.35),
  }
}
