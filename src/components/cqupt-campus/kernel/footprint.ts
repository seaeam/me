export type Ring = readonly (readonly number[])[]

export interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

export function bounds(points: Ring): Bounds {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])

  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}

export function contains([x, y]: readonly number[], ring: Ring) {
  let inside = false

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i]
    const [bx, by] = ring[j]

    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside
  }

  return inside
}

export function segmentDistance(
  x: number,
  y: number,
  a: readonly number[],
  b: readonly number[],
) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]

  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)),
  )

  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
}

export function roadWidth(use?: string) {
  if (['footway', 'path', 'steps'].includes(use ?? '')) return 2.1

  return use === 'secondary' ? 9 : 5
}
