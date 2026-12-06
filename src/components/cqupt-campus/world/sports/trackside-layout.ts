import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField } from '../../kernel/model-types'
import { stadiumLayout } from './athletics'
import { bounds } from '../../kernel/footprint'

function placement(
  center: Coordinate,
  angle: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle)

  const ring = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ].map(([x, y]): Coordinate => [
    center[0] + x * cos - y * sin,
    center[1] + x * sin + y * cos,
  ])

  return { center, angle, box: bounds(ring), rings: [ring] }
}

// Both the furniture mesh and the route home use these metre-based footprints.
export function tracksidePlacements(
  field: CampusField,
  layout?: ReturnType<typeof stadiumLayout>,
) {
  if (!['太极运动场', '风华运动场'].includes(field.name ?? '') || !field.frame)
    return []

  const { point, halfWidth } = layout ?? stadiumLayout(field)

  const mid = point(0, 0),
    axis = point(1, 0),
    left = point(0, 1)

  const angle = Math.atan2(axis[1] - mid[1], axis[0] - mid[0])

  if (field.name === '太极运动场') {
    const side = left[0] < mid[0] ? 1 : -1
    const heading = angle + (side < 0 ? Math.PI : 0)

    return [-12, 12].map((x) =>
      placement(
        point(x, side * (halfWidth + 1.6)),
        heading,
        -3.49,
        -0.64,
        3.49,
        0.64,
      ),
    )
  }

  const event = field.events?.find((e) => e.type === 'long_jump')

  if (!event) return []

  const dx = event.point[0] - mid[0],
    dy = event.point[1] - mid[1]

  const x = dx * (axis[0] - mid[0]) + dy * (axis[1] - mid[1]),
    y = dx * (left[0] - mid[0]) + dy * (left[1] - mid[1])

  // The eight-metre pit ends beside the measuring rail and the rake stand.
  const station = point(x + Math.sign(x) * 2.65, y - Math.sign(y) * 7.6)

  return [placement(station, angle, -1.07, -2.25, 0.1, 2.25)]
}
