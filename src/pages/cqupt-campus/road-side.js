// A kerb and the road centre cover different distances through a bend.
// Measure the offset line once; both traffic and route dashes then use metres
// on that line. Looking across the bend keeps the inside kerb from folding
// back on itself where the centreline radius is smaller than its offset.
export function roadSide(path, offset, start = 0, end = path.length) {
  const count = Math.max(1, Math.ceil((end - start) / 0.45))
  const reach = Math.abs(offset) * 2
  const points = []
  let length = 0

  for (let i = 0; i <= count; i++) {
    const d = start + ((end - start) * i) / count
    const p = path.at(d)

    const a = path.at(Math.max(start, d - reach)),
      b = path.at(Math.min(end, d + reach))

    const dx = b.x - a.x,
      dy = b.y - a.y

    const h = Math.hypot(dx, dy) > 0.001 ? Math.atan2(dy, dx) : p.h

    const x = p.x - offset * Math.sin(h),
      y = p.y + offset * Math.cos(h)

    const last = points.at(-1)

    if (last) length += Math.hypot(x - last.x, y - last.y)

    points.push({ x, y, s: length, h })
  }

  for (const [i, p] of points.entries()) {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(count, i + 1)]

    const h = Math.atan2(b.y - a.y, b.x - a.x)
    const previous = points[i - 1]?.h ?? h

    p.h = previous + Math.atan2(Math.sin(h - previous), Math.cos(h - previous))
  }

  return {
    length,
    closed: false,
    distanceAt(d) {
      const f = Math.max(
        0,
        Math.min(count, ((d - start) / (end - start)) * count),
      )

      const i = Math.min(count - 1, Math.floor(f))

      return points[i].s + (f - i) * (points[i + 1].s - points[i].s)
    },
    at(d) {
      let lo = 0,
        hi = count

      while (hi - lo > 1) {
        const mid = Math.floor((hi + lo) / 2)

        if (points[mid].s <= d) lo = mid
        else hi = mid
      }

      const a = points[lo],
        b = points[hi]

      const f = (d - a.s) / (b.s - a.s || 1)

      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        h: a.h + (b.h - a.h) * Math.max(0, Math.min(1, f)),
      }
    },
  }
}
