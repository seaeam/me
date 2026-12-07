export type Ring = readonly (readonly number[])[]

export interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

// Query the cells touched by the padded footprint. Bucket insertion keeps
// source order for equally near stops; callers check their exact geometry.
export function nearbyFootprints<T extends { box: Bounds }>(
  places: readonly T[],
  padding: number,
) {
  const columns = new Map<number, Map<number, T[]>>()
  const cell = (v: number) => Math.floor(v / 32)
  const empty: readonly T[] = []

  for (const place of places) {
    const box = place.box

    if (!box) continue

    for (let x = cell(box.minX - padding); x <= cell(box.maxX + padding); x++) {
      if (!columns.has(x)) columns.set(x, new Map())

      const column = columns.get(x)!

      for (
        let y = cell(box.minY - padding);
        y <= cell(box.maxY + padding);
        y++
      ) {
        if (!column.has(y)) column.set(y, [])

        column.get(y)!.push(place)
      }
    }
  }

  return (x: number, y: number) => columns.get(cell(x))?.get(cell(y)) ?? empty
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
