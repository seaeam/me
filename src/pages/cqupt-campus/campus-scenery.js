import { Group } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { lampPost } from '../post/components/factory-yard/vendor/yard/world/ground'
import { occupies } from './clearance'
import { courtAxes } from './court'
import { contains } from './model'

function segmentDistance(x, y, a, b) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]

  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)),
  )

  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
}

export function streetLights({
  roads,
  buildings,
  fields,
  boundary,
  elevation,
}) {
  const streets = roads.filter((r) =>
    ['unclassified', 'residential', 'service', 'footway'].includes(r.use),
  )

  const part = new Part(),
    posts = []

  for (const road of streets) {
    const path = new Path(road.points, 2),
      n = Math.floor(path.length / 32)

    for (let i = 0; i < n; i++) {
      const p = path.at(((i + 0.5) * path.length) / n)
      const side = road.use === 'footway' ? 3.5 : 5.8

      for (const sign of [1, -1]) {
        const ax = sign * Math.sin(p.h),
          ay = -sign * Math.cos(p.h)

        const x = p.x - side * ax,
          y = p.y - side * ay

        if (boundary && !contains([x, y], boundary)) continue
        if ([...buildings, ...fields].some((b) => occupies([x, y], b, 1)))
          continue
        if (posts.some(([u, v]) => Math.hypot(x - u, y - v) < 17)) continue
        if (
          streets.some(
            (r) =>
              r !== road &&
              r.points
                .slice(1)
                .some(
                  (b, j) =>
                    segmentDistance(x, y, r.points[j], b) <
                    (r.use === 'footway' ? 2.3 : 4.8),
                ),
          )
        )
          continue

        lampPost(part, x, y, ax, ay, elevation(x, y))
        posts.push([x, y, ax, ay])
        break
      }
    }
  }

  return { group: part.build('street-lamps'), posts }
}

export function spectatorStand(field, elevation) {
  const group = new Group()

  if (!field.use.includes('soccer')) return group

  const { point } = courtAxes(field.frame),
    taiji = field.name === '太极运动场'

  const direction = point(0.99, 0.5),
    start = point(0, 0.5),
    span = Math.hypot(direction[0] - start[0], direction[1] - start[1]) / 0.99

  const left = point(0.5, 0),
    right = point(0.5, 1)

  const west = left[0] < right[0] ? 0 : 1

  const tiers = new Part(),
    roof = new Part(),
    aisles = new Part()

  function build(edge, rows, covered, begin, end) {
    const back = point(0, edge),
      opposite = point(0, 1 - edge)

    const width = Math.hypot(opposite[0] - back[0], opposite[1] - back[1])
    const fraction = (d) => edge + ((edge === 0 ? 1 : -1) * d) / width

    const at = (x, y, z) => {
      const xy = point(x / span, fraction(y))

      return W(...xy, elevation(...xy) + z)
    }

    function deck(part, x1, x2, y1, y2, h1, h2, tone = 'deck') {
      const q = [at(x1, y1, h1), at(x2, y1, h1), at(x2, y2, h2), at(x1, y2, h2)]

      part.poly(tone, q)
      part.seg('line', q[0], q[1])
      part.seg('detail', q[0], q[3])
    }

    const x0 = begin * span,
      x1 = end * span

    for (let i = 0; i < rows; i++) {
      const y = 1.2 + (rows - i) * 0.82,
        z = 0.3 + i * 0.34

      deck(tiers, x0, x1, y, y - 0.82, z, z)
      deck(tiers, x0, x1, y, y, z - 0.34, z, 'body')
      for (let x = x0 + 3; x < x1 - 2; x += 10) {
        deck(aisles, x, x + 1.15, y, y - 0.4, z + 0.03, z + 0.03)
        deck(aisles, x, x + 1.15, y - 0.4, y - 0.82, z + 0.19, z + 0.19)
        // Bench bands end on either side of each stair aisle.
        deck(
          tiers,
          x + 1.45,
          Math.min(x + 9.6, x1),
          y - 0.18,
          y - 0.53,
          z + 0.18,
          z + 0.18,
          'body',
        )
      }
    }

    if (!covered) return

    const ca = taiji ? x0 : x0 + (x1 - x0) * 0.32,
      cb = taiji ? x1 : x1 - (x1 - x0) * 0.32

    const high = rows * 0.34 + 3.4

    for (let x = ca + 1; x < cb; x += 9) {
      roof.seg('line', at(x, 1, 0), at(x, 1, high))
      roof.seg(
        'line',
        at(x, 1, high - 0.65),
        at(x, rows * 0.82 + 2, high + 0.24),
      )
    }

    deck(roof, ca, cb, 0.5, rows * 0.82 + 2.2, high, high + 0.25)
  }

  build(taiji ? west : 1 - west, taiji ? 10 : 5, true, 0.12, 0.88)
  if (taiji) build(1 - west, 5, false, 0.13, 0.87)

  group.add(
    tiers.build('seating-tiers'),
    roof.build('canopy'),
    aisles.build('aisles'),
  )

  return group
}
