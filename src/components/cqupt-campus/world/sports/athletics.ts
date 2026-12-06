import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField } from '../../kernel/model-types'
import type { DrawField } from './field-types'
import { CampusPath as Path } from '../../sim/traffic/campus-path'
import { courtAxes } from './court'
import { markFieldEvents } from './field-events'

const laneCount = 8

// Fit the World Athletics oval to the mapped footprint, leaving an apron in
// front of the grandstands. The school photographs establish their sides;
// the lane radii and field dimensions are illustrative, in metres.
export function stadiumLayout(field: CampusField) {
  const axes = courtAxes(field.frame)

  const length = Math.max(axes.ab, axes.bc),
    width = Math.min(axes.ab, axes.bc)

  const a = axes.point(0, 0.5),
    b = axes.point(1, 0.5)

  const heading = Math.atan2(b[1] - a[1], b[0] - a[0])

  const dx = Math.cos(heading),
    dy = Math.sin(heading)

  const west = axes.point(0.5, 0)[0] < axes.point(0.5, 1)[0] ? 0 : 1
  const taiji = field.name === '太极运动场'

  const westApron = taiji ? 12.5 : 1.5,
    eastApron = 7.5

  const laneWidth = 1.22

  const radius = Math.min(
    36.5,
    (width - westApron - eastApron) / 2 - laneCount * laneWidth,
  )

  const outer = radius + laneCount * laneWidth
  const left = west === 0 ? westApron : eastApron
  const right = west === 1 ? westApron : eastApron

  const lateral = Math.max(
    left + outer,
    Math.min(width / 2, width - right - outer),
  )

  const center = axes.point(0.5, lateral / width)

  const straight = Math.min(
    (400 - 2 * Math.PI * (radius + 0.3)) / 2,
    length - 2 * outer - 2,
  )

  function point(x: number, y: number): Coordinate {
    return [center[0] + x * dx - y * dy, center[1] + x * dy + y * dx]
  }

  function lane(index: number) {
    const r = radius + index * laneWidth
    const end = straight / 2 + r
    const start = point(straight / 2 - 1, r)

    // Yard fillets the four right angles into exact quarter-circles. Start on
    // the straight so the heading is continuous when the distance wraps.
    return new Path(
      [
        start,
        point(end, r),
        point(end, -r),
        point(-end, -r),
        point(-end, r),
        start,
      ],
      r,
      true,
    )
  }

  const halfLength = Math.min(52.5, straight / 2 + radius / 3)
  const endOffset = Math.max(0, halfLength - straight / 2)
  const halfWidth = Math.min(34, Math.sqrt(radius ** 2 - endOffset ** 2) - 1.5)

  return { lane, point, halfLength, halfWidth, radius, straight, outer }
}

// Markings and moving runners both sample the same metre-based lane paths.
export function markStadium(field: CampusField, draw: DrawField) {
  const layout = stadiumLayout(field)
  const { lane, point, halfLength, halfWidth } = layout

  for (let i = 0; i <= laneCount; i++) {
    const track = lane(i)
    const count = Math.ceil(track.length / 2)

    const points = Array.from({ length: count + 1 }, (_, k): Coordinate => {
      const p = track.at((k / count) * track.length)

      return [p.x, p.y]
    })

    draw(points, 'line', true)
  }

  const strip = (points: Coordinate[], color = 'line', stroke = true) =>
    draw(
      points.map(([x, y]) => point(x, y)),
      color,
      stroke,
    )

  const box = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ): Coordinate[] => [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ]

  for (let i = 0; i < 10; i++)
    strip(
      box(
        -halfLength + (i * halfLength) / 5,
        -halfWidth,
        -halfLength + ((i + 1) * halfLength) / 5,
        halfWidth,
      ),
      i % 2 ? 'grass' : 'ground',
      false,
    )

  strip(box(-halfLength, -halfWidth, halfLength, halfWidth))
  strip([
    [0, -halfWidth],
    [0, halfWidth],
  ])

  function arc(
    x: number,
    y: number,
    r: number,
    start: number,
    end: number,
    color = 'line',
    stroke = true,
  ) {
    strip(
      Array.from({ length: 33 }, (_, i) => {
        const angle = start + ((end - start) * i) / 32

        return [x + r * Math.cos(angle), y + r * Math.sin(angle)]
      }),
      color,
      stroke,
    )
  }

  arc(0, 0, 9.15, 0, 2 * Math.PI)
  arc(0, 0, 0.14, 0, 2 * Math.PI, 'line', false)
  for (const side of [-1, 1]) {
    const goal = side * halfLength
    const penalty = goal - side * 11
    const direction = side === 1 ? Math.PI : 0
    const spread = Math.acos(5.5 / 9.15)

    for (const depth of [5.5, 16.5]) {
      const y = 3.66 + depth
      const x = goal - side * depth

      strip([
        [goal, -y],
        [x, -y],
        [x, y],
        [goal, y],
      ])
    }

    arc(penalty, 0, 0.14, 0, 2 * Math.PI, 'line', false)
    arc(penalty, 0, 9.15, direction - spread, direction + spread)
  }

  markFieldEvents(field, layout, draw)
}
