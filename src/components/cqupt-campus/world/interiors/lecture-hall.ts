import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { Group } from 'three'
import type { Bounds } from '../../kernel/footprint'
import { forumParticipants } from '../../sim/activities/forum-session'
import type {
  Fits,
  IndoorActor,
  StudyDesk,
} from '../buildings/interior-layout-types'
import type {
  PlanPoint,
  RoomPiece,
  RoomRectangle,
  RoomSeat,
  RoomStation,
  ToWorld,
} from '../buildings/room-types'
import { forumDepth, forumFurniture, forumWidth } from './yifu-forum'

interface LectureHall {
  group: Group
  corners: PlanPoint[]
  audience: RoomSeat[]
  participants: IndoorActor[]
  reserved: RoomRectangle
}

// The event photograph shows the screen centred behind a shallow stage and
// the lectern to its left. Dimensions, seat count and aisles are modelled.
function furniture(width: number, depth: number, seats: PlanPoint[]) {
  const hall = new Group()

  const wall = new Part(),
    stage = new Part(),
    screen = new Part(),
    lectern = new Part()

  const chairs = new Part(),
    tables = new Part()

  const left = -width / 2,
    front = -depth / 2

  wall.box(left, front, 0, width, 0.16, 1.25)
  wall.box(left, front, 0, 0.16, depth, 1.25)
  wall.box(-left - 0.16, front, 0, 0.16, depth, 1.25)
  for (const x of [left, 0.85])
    wall.box(x, -front - 0.16, 0, -left - 0.85, 0.16, 1.25)

  stage.box(left + 0.18, front + 0.17, 0, width - 0.36, 2.45, 0.32)
  stage.box(left + 0.18, front + 2.62, 0, width - 0.36, 0.3, 0.16)
  screen.box(-2.35, front + 0.18, 0.76, 4.7, 0.14, 2.66, 'k')
  screen.box(-2.27, front + 0.32, 0.84, 4.54, 0.025, 2.5)

  const podium = Math.max(-4.04, left + 0.65)

  lectern.box(podium, front + 1.18, 0.32, 1.16, 0.76, 0.1, 'k')
  lectern.box(podium + 0.17, front + 1.27, 0.42, 0.82, 0.54, 0.94, 'k')
  lectern.box(podium - 0.14, front + 1.08, 1.36, 1.45, 0.91, 0.11, 'k')

  // Each bank has a writing surface. The centre aisle connects the rear
  // doorway to the clear strip in front of the first row.
  const columns = Math.min(6, Math.floor((width / 2 - 1.48) / 0.66))
  const bankWidth = columns * 0.66

  for (let row = 0; 4 + row * 1.25 < depth - 1.6; row++) {
    const y = front + 4 + row * 1.25

    for (const x of [-0.78 - bankWidth, 0.78]) {
      tables.box(x, y, 0.72, bankWidth, 0.39, 0.06)
      for (const dx of [0.13, bankWidth - 0.2])
        tables.box(x + dx, y + 0.04, 0, 0.07, 0.31, 0.72)

      for (let col = 0; col < columns; col++) {
        const xx = x + col * 0.66 + 0.075

        chairs.box(xx + 0.09, y + 0.48, 0, 0.33, 0.35, 0.39)
        chairs.box(xx, y + 0.45, 0.39, 0.51, 0.44, 0.09)
        chairs.box(xx, y + 0.84, 0.48, 0.51, 0.08, 0.43)
        seats.push([xx + 0.255, y + 0.66])
      }
    }
  }

  hall.add(
    wall.build('lecture-walls'),
    stage.build('lecture-stage'),
    screen.build('projection-screen'),
    lectern.build('lecture-lectern'),
    chairs.build('lecture-seats'),
    tables.build('lecture-tables'),
  )

  return hall
}

export function placeLectureHall(
  bounds: Bounds,
  fits: Fits,
  toWorld: ToWorld,
  entrance: PlanPoint,
  heading: number,
  base: number,
  wing: PlanPoint | null,
  sizes: PlanPoint[] = [[12.8, 16]],
  seed?: string,
): LectureHall | null {
  const [width, depth] = wing ? [forumWidth, forumDepth] : sizes[0]

  let best,
    nearest = Infinity

  const increment = wing ? 0.5 : 1.5
  const margin = wing ? 0.4 : 1.5

  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ]) {
    const w = dx ? depth : width,
      d = dy ? depth : width

    for (
      let y = bounds.minY + d / 2 + 1;
      y <= bounds.maxY - d / 2 - 1;
      y += increment
    )
      for (
        let x = bounds.minX + w / 2 + 1;
        x <= bounds.maxX - w / 2 - 1;
        x += increment
      ) {
        const door = toWorld(x + (dx * depth) / 2, y + (dy * depth) / 2)

        let distance = Math.hypot(door[0] - entrance[0], door[1] - entrance[1])

        if (wing) {
          const center = toWorld(x, y)

          distance += 3 * Math.hypot(center[0] - wing[0], center[1] - wing[1])
        }

        if (distance >= nearest || !fits(x, y, w + margin, d + margin, 1.5))
          continue

        best = { x, y, w, d, dx, dy }
        nearest = distance
      }
  }

  if (!best) {
    return sizes.length > 1
      ? placeLectureHall(
          bounds,
          fits,
          toWorld,
          entrance,
          heading,
          base,
          wing,
          sizes.slice(1),
          seed,
        )
      : null
  }

  const { x, y, w, d, dx, dy } = best

  const world = (u: number, v: number) =>
    toWorld(x + u * dy + v * dx, y - u * dx + v * dy)

  const bearing = heading + Math.atan2(-dx, dy)

  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => world((a * width) / 2, (b * depth) / 2))

  const [wx, wy] = toWorld(x, y)
  const seats: PlanPoint[] = []
  const forumSeats: import('./yifu-forum').ForumSeat[] = []

  const group = wing
    ? forumFurniture(forumSeats)
    : furniture(width, depth, seats)

  group.position.set(wx, base, wy)
  group.rotation.y = -bearing

  return {
    group,
    corners,
    audience: wing
      ? []
      : seats.map<RoomSeat>(([x, y]) => [
          ...world(x, y),
          bearing - Math.PI / 2,
          0,
          0.48,
        ]),
    participants: wing
      ? forumParticipants(forumSeats, world, bearing, -depth / 2, seed)
      : [],
    reserved: { x, y, w: w + 1.5, d: d + 1.5 },
  }
}

export function lectureSupport(
  kind: string,
  piece: RoomPiece,
  desk: StudyDesk,
  seats: RoomSeat[],
  tasks: RoomStation[],
) {
  if (kind === 'auditorium-control') {
    const controls = piece('av-control')

    desk(controls, 0, 0)
    for (const x of [-0.6, 0.03]) {
      controls.box(x, -0.27, 0.82, 0.57, 0.07, 0.37, 'k')
      controls.box(x + 0.035, -0.195, 0.85, 0.5, 0.015, 0.3, 'g')
    }

    for (let i = 0; i < 7; i++)
      controls.box(-0.48 + i * 0.14, 0.06, 0.81, 0.05, 0.14, 0.032, 'k')

    const rack = piece('amplifier-rack')

    rack.box(1.13, -1.75, 0, 0.84, 0.76, 1.58, 'k')
    for (let i = 0; i < 6; i++)
      rack.box(1.17, -0.98, 0.15 + i * 0.21, 0.76, 0.02, 0.14, 'g')

    seats.push([0, 0.8, -Math.PI / 2, 0, 0.47])
    tasks.push({ deskTask: 'catalogueSearch' })

    return
  }
  if (kind === 'auditorium-storage') {
    const p = piece('portable-equipment')

    for (const x of [-1.44, -0.35, 0.76]) {
      p.box(x, -1.56, 0.14, 0.9, 0.68, 0.59, 'k')
      p.box(x - 0.015, -1.58, 0.67, 0.93, 0.72, 0.1)
      for (const dx of [0.06, 0.73]) p.box(x + dx, -1.5, 0, 0.1, 0.11, 0.14)
    }

    return
  }
  if (kind === 'auditorium-discussion') {
    const table = piece('discussion-table')

    table.cylZ(0, 0, 0, 0.45, 0.065, 16, 'k')
    table.cylZ(0, 0, 0.065, 0.13, 0.665, 12)
    table.cylZ(0, 0, 0.73, 0.86, 0.07, 24)

    const chairs = piece('roundtable-seats')

    for (const [x, y] of [
      [1, 0],
      [0, -1],
      [-1, 0],
      [0, 1],
    ]) {
      const cx = x * 1.15,
        cy = y * 1.15

      chairs.cylZ(cx, cy, 0, 0.18, 0.4, 8)
      chairs.cylZ(cx, cy, 0.4, 0.255, 0.07, 12)

      const width = x ? 0.075 : 0.46,
        depth = y ? 0.075 : 0.46

      chairs.box(
        cx + x * 0.24 - width / 2,
        cy + y * 0.24 - depth / 2,
        0.45,
        width,
        depth,
        0.4,
      )
      seats.push([cx, cy, Math.atan2(-y, -x), 0, 0.47])
      tasks.push({ deskTask: 'takingNotes' })
    }

    return
  }
  if (kind === 'auditorium-seminar') {
    const table = piece('seminar-tables')

    for (const x of [-0.95, 0.95]) {
      for (const sign of [-1, 1]) {
        table.box(x - 0.67, sign * 0.38 - 0.22, 0.73, 1.34, 0.48, 0.07)
        for (const dx of [-0.54, 0.48])
          table.box(x + dx, sign * 0.38 - 0.18, 0, 0.07, 0.36, 0.73)

        table.box(x - 0.23, sign * 0.96 - 0.21, 0.4, 0.46, 0.43, 0.07)
        table.box(x - 0.22, sign * 1.19 - 0.04, 0, 0.44, 0.08, 0.84)
        seats.push([x, sign * 0.96, (-sign * Math.PI) / 2, 0, 0.47])
        tasks.push({ deskTask: 'takingNotes' })
      }
    }

    const board = piece('workshop-board')

    board.box(-1.52, -2.12, 0.64, 3.04, 0.08, 1.23)
    for (const x of [-1.36, 1.27]) board.box(x, -2.17, 0, 0.09, 0.19, 0.65)

    return
  }

  const rehearsal = kind === 'auditorium-rehearsal'
  const p = piece(rehearsal ? 'rehearsal-lectern' : 'conference-checkin')

  desk(p, -0.2, 0.15)
  seats.push([-0.2, 0.95, -Math.PI / 2, 0, 0.47])
  tasks.push({ deskTask: rehearsal ? 'takingNotes' : 'signingUp' })
  if (rehearsal) {
    p.box(-1.37, -1.94, 0.61, 2.74, 0.08, 1.48, 'k')
    p.box(-1.29, -1.85, 0.69, 2.58, 0.024, 1.32)
    p.box(0.88, -0.86, 0, 0.55, 0.46, 1.01)
    p.box(0.82, -0.91, 1.01, 0.67, 0.55, 0.08)
  } else {
    for (const x of [-1.39, 0.75]) {
      p.box(x, -1.72, 0, 0.64, 0.46, 1.04)
      for (let i = 0; i < 3; i++)
        p.box(x + 0.03, -1.28, 0.3 + i * 0.26, 0.58, 0.11, 0.065)
    }

    p.box(-0.62, 0.18, 0.8, 0.61, 0.27, 0.035)
  }
}
