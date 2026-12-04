import { contains } from './footprint'

export function occupies(point, building, radius = 0) {
  const [x, y] = point
  const { box, rings } = building

  if (
    !rings ||
    x < box.minX - radius ||
    x > box.maxX + radius ||
    y < box.minY - radius ||
    y > box.maxY + radius
  )
    return false
  if (
    contains(point, rings[0]) &&
    !rings.slice(1).some((r) => contains(point, r))
  )
    return true

  for (const ring of rings)
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1]

      const u = Math.max(
        0,
        Math.min(
          1,
          ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1),
        ),
      )

      if (
        (x - a[0] - u * dx) ** 2 + (y - a[1] - u * dy) ** 2 <=
        radius * radius
      )
        return true
    }

  return false
}

// Keep the continuous, collision-free stretches of the original filleted
// path. Slicing by arc length preserves the curvature and heading at corners.
export function clearRuns(path, buildings, radius) {
  if (!buildings.length) return [path]

  const runs = []
  const step = 2
  const count = Math.ceil(path.length / step)
  let start = null
  let last = 0

  for (let i = 0; i <= count; i++) {
    const s = (path.length * i) / count
    const p = path.at(s)

    const free = !buildings.some((b) =>
      occupies([p.x, p.y], b, radius + step / 2),
    )

    if (free && start === null) start = s
    if (start !== null && (!free || i === count)) {
      const end = free ? s : last,
        offset = start

      if (end - offset >= 24)
        runs.push(
          offset === 0 && end === path.length
            ? path
            : {
                length: end - offset,
                closed: false,
                at: (d) => path.at(offset + d),
              },
        )

      start = null
    }

    last = s
  }

  return runs
}
