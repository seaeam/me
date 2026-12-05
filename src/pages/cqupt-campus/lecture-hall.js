import { Group } from 'three'
import { forumParticipants } from './forum-session'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { forumDepth, forumFurniture, forumWidth } from './yifu-forum'

// The event photograph shows the screen centred behind a shallow stage and
// the lectern to its left. Dimensions, seat count and aisles are modelled.
function furniture(width, depth) {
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
  lectern.box(-4.04, front + 1.18, 0.32, 1.16, 0.76, 0.1, 'k')
  lectern.box(-3.87, front + 1.27, 0.42, 0.82, 0.54, 0.94, 'k')
  lectern.box(-4.18, front + 1.08, 1.36, 1.45, 0.91, 0.11, 'k')

  // Each bank has a writing surface. The centre aisle connects the rear
  // doorway to the clear strip in front of the first row.
  for (let row = 0; row < 9; row++) {
    const y = front + 4 + row * 1.25

    for (const x of [-4.74, 0.78]) {
      tables.box(x, y, 0.72, 3.96, 0.39, 0.06)
      for (const dx of [0.13, 3.76])
        tables.box(x + dx, y + 0.04, 0, 0.07, 0.31, 0.72)

      for (let col = 0; col < 6; col++) {
        const xx = x + col * 0.66 + 0.075

        chairs.box(xx + 0.09, y + 0.48, 0, 0.33, 0.35, 0.39)
        chairs.box(xx, y + 0.45, 0.39, 0.51, 0.44, 0.09)
        chairs.box(xx, y + 0.84, 0.48, 0.51, 0.08, 0.43)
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
  bounds,
  fits,
  toWorld,
  entrance,
  heading,
  base,
  wing,
) {
  const width = wing ? forumWidth : 12.8
  const depth = wing ? forumDepth : 16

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

  if (!best) return null

  const { x, y, w, d, dx, dy } = best

  const world = (u, v) => toWorld(x + u * dy + v * dx, y - u * dx + v * dy)
  const bearing = heading + Math.atan2(-dx, dy)

  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => world((a * width) / 2, (b * depth) / 2))

  const [wx, wy] = toWorld(x, y)
  const seats = []
  const group = wing ? forumFurniture(seats) : furniture(width, depth)

  group.position.set(wx, base, wy)
  group.rotation.y = -bearing

  return {
    group,
    corners,
    participants: wing
      ? forumParticipants(seats, world, bearing, -depth / 2)
      : [],
    reserved: { x, y, w: w + 1.5, d: d + 1.5 },
  }
}
