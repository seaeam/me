import { bounds, contains } from '../../kernel/footprint'
import type { PlanPoint, RoomRectangle, ToWorld } from './room-types'

export function roomFrame(
  rings: readonly (readonly PlanPoint[])[],
  besideStair: (x: number, y: number) => boolean,
) {
  const [outer, ...holes] = rings

  const edge = outer.slice(1).reduce(
    (best, p, i) => {
      const dx = p[0] - outer[i][0],
        dy = p[1] - outer[i][1],
        length = Math.hypot(dx, dy)

      return length > best.length ? { length, h: Math.atan2(dy, dx) } : best
    },
    { length: 0, h: 0 },
  )

  const h = edge.h,
    c = Math.cos(h),
    s = Math.sin(h)

  const origin = outer[0]

  const toWorld: ToWorld = (x, y) => [
    origin[0] + x * c - y * s,
    origin[1] + x * s + y * c,
  ]

  const cornersOf = (x: number, y: number, width: number, depth: number) => [
    toWorld(x - width / 2, y - depth / 2),
    toWorld(x + width / 2, y - depth / 2),
    toWorld(x + width / 2, y + depth / 2),
    toWorld(x - width / 2, y + depth / 2),
  ]

  const toLocal = (p: readonly number[]): PlanPoint => [
    (p[0] - origin[0]) * c + (p[1] - origin[1]) * s,
    -(p[0] - origin[0]) * s + (p[1] - origin[1]) * c,
  ]

  const bnd = bounds(outer.map(toLocal))

  const walkable = (p: PlanPoint) =>
    contains(p, outer) &&
    !holes.some((r) => contains(p, r)) &&
    !besideStair(...p)

  return { outer, origin, h, bnd, toWorld, toLocal, cornersOf, walkable }
}

export function roomClearance(
  reserved: readonly RoomRectangle[],
  toWorld: ToWorld,
  good: (point: PlanPoint) => boolean,
  defaultSpacing: number,
) {
  return (
    x: number,
    y: number,
    ww: number,
    dd: number,
    spacing = defaultSpacing,
  ) => {
    if (
      reserved.some(
        (r) =>
          Math.abs(x - r.x) < (ww + r.w) / 2 + 0.12 &&
          Math.abs(y - r.y) < (dd + r.d) / 2 + 0.12,
      )
    )
      return false

    const nx = spacing ? Math.ceil(ww / spacing) : 4
    const ny = spacing ? Math.ceil(dd / spacing) : 4

    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= ny; j++)
        if (!good(toWorld(x + ww * (i / nx - 0.5), y + dd * (j / ny - 0.5))))
          return false

    return true
  }
}
