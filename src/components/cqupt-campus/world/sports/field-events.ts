import type { CampusField } from '../../kernel/model-types'
import type { PlanAt, DrawField } from './field-types'
import type { stadiumLayout } from './athletics'

function markShotCircle(
  field: CampusField,
  point: PlanAt,
  x: number,
  y: number,
  draw: DrawField,
) {
  const r = 2.135 / 2

  const angle =
    field.name === '风华运动场'
      ? Math.atan2(-Math.sign(y), 0.3 * Math.sign(x))
      : Math.atan2(-0.3 * Math.sign(y), Math.sign(x))

  const arc = (distance: number, spread: number) =>
    Array.from({ length: 33 }, (_, k) => {
      const a = angle + ((2 * k) / 32 - 1) * spread

      return point(x + distance * Math.cos(a), y + distance * Math.sin(a))
    })

  const circle = arc(r, Math.PI)

  draw(circle, 'detail', false)
  draw(circle, 'line', true)
  draw([...arc(r, 0.6), ...arc(r + 0.112, 0.6).reverse()], 'line', false)

  // Show the opening of the sector; the landing area's reach is unknown.
  const halfAngle = (17.46 * Math.PI) / 180

  for (const a of [angle - halfAngle, angle + halfAngle])
    draw(
      [r, 8].map((d) => point(x + d * Math.cos(a), y + d * Math.sin(a))),
      'line',
      true,
    )
}

function markJumpRunway(
  type: string,
  layout: ReturnType<typeof stadiumLayout>,
  x: number,
  y: number,
  draw: DrawField,
) {
  const { point, radius, straight, outer } = layout
  const outside = Math.abs(y) > outer
  // The end-area runways cross behind the goal. The outer ones run down
  // the sideline. In both cases d increases back from the far end of the pit.
  const dir = Math.sign(outside ? x : y)
  const triple = type === 'triple_jump'
  const axial = outside ? x : x + (triple ? 0.55 * dir : 0)

  const curbAt = (along: number) =>
    Math.sqrt(
      Math.max(
        0,
        radius ** 2 - Math.max(0, Math.abs(along) - straight / 2) ** 2,
      ),
    )

  const insideWidth = curbAt(Math.abs(axial) + 1.45)

  const lateral = outside
    ? Math.sign(y) * Math.max(Math.abs(y), outer + 1.75)
    : dir * Math.min(Math.abs(y), insideWidth - 0.5)

  const at = (d: number, w: number) =>
    outside
      ? point(axial - d * dir, lateral + w)
      : point(axial + w, lateral - d * dir)

  const rect = (a: number, b: number, w: number) => [
    at(a, -w),
    at(b, -w),
    at(b, w),
    at(a, w),
    at(a, -w),
  ]

  const pit = rect(0, 8, 1.45)
  const board = 8 + (triple ? 11 : 2)

  const start = outside
    ? board + 40
    : Math.min(board + 40, Math.abs(lateral) + insideWidth - 0.5)

  draw(pit, 'sand', false)
  draw(pit, 'line', true)
  for (const w of [-0.61, 0.61]) draw([at(8, w), at(start, w)], 'line', true)

  draw(rect(board, board + 0.2, 0.61), 'ink', false)
}

// Each map node identifies a facility. Fit its illustrated edges and
// orientation to the space between the goals, the track and the stands.
export function markFieldEvents(
  field: CampusField,
  layout: ReturnType<typeof stadiumLayout>,
  draw: DrawField,
) {
  const { point } = layout
  const origin = point(0, 0)

  const axes = [point(1, 0), point(0, 1)].map(([x, y]) => [
    x - origin[0],
    y - origin[1],
  ])

  for (const event of field.events ?? []) {
    const [x, y] = axes.map(
      ([u, v]) =>
        (event.point[0] - origin[0]) * u + (event.point[1] - origin[1]) * v,
    )

    if (event.type === 'shot_put') markShotCircle(field, point, x, y, draw)
    else markJumpRunway(event.type, layout, x, y, draw)
  }
}
