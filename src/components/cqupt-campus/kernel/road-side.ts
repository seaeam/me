import type { Heading, TrafficPath } from '../sim/traffic/traffic-types'

type Clear = (x: number, y: number, heading: number) => boolean

interface LanePoint extends Heading {
  width: number
  s: number
}

export function trafficLane(centre: TrafficPath, overrun = 0, clear?: Clear) {
  // A 1:20 taper moves a bus nose less than 0.3 m sideways in half a body length.
  return roadSide(centre, 1.45, -overrun, centre.length + overrun, clear, {
    minimum: -1.45,
    taper: 0.05,
  })
}

// A kerb and the road centre cover different distances through a bend.
// Measure the offset line once; both traffic and route dashes then use metres
// on that line. Looking across the bend keeps the inside kerb from folding
// back on itself where the centreline radius is smaller than its offset.
export function roadSide(
  path: TrafficPath,
  offset: number,
  start = 0,
  end = path.length,
  clear?: Clear,
  { minimum = 1.7, taper = 0.35 } = {},
) {
  const count = Math.max(1, Math.ceil((end - start) / 0.45))
  const reach = Math.abs(offset) * 2
  const points: LanePoint[] = []
  let length = 0

  for (let i = 0; i <= count; i++) {
    const d = start + ((end - start) * i) / count
    const p = path.at(d)

    const a = path.at(Math.max(start, d - reach)),
      b = path.at(Math.min(end, d + reach))

    const dx = b.x - a.x,
      dy = b.y - a.y

    const h = Math.hypot(dx, dy) > 0.001 ? Math.atan2(dy, dx) : p.h

    let width = offset

    if (clear) {
      // Pull in gradually before a narrow frontage, within the usable strip.
      while (
        width > minimum &&
        !clear(p.x - width * Math.sin(h), p.y + width * Math.cos(h), h)
      )
        width = Math.max(minimum, width - 0.1)
    }

    points.push({ x: p.x, y: p.y, width, h, s: 0 })
  }

  if (clear) {
    const slope = (taper * (end - start)) / count

    for (let i = 1; i <= count; i++)
      points[i].width = Math.min(points[i].width, points[i - 1].width + slope)

    for (let i = count - 1; i >= 0; i--)
      points[i].width = Math.min(points[i].width, points[i + 1].width + slope)
  }

  for (const [i, p] of points.entries()) {
    p.x -= p.width * Math.sin(p.h)
    p.y += p.width * Math.cos(p.h)
    if (i) length += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y)

    p.s = length
  }

  for (const [i, p] of points.entries()) {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(count, i + 1)]

    const h = Math.atan2(b.y - a.y, b.x - a.x)
    const previous = points[i - 1]?.h ?? h

    p.h = previous + Math.atan2(Math.sin(h - previous), Math.cos(h - previous))
  }

  // Bodies and route dashes repeatedly sample the same lane. Each metre
  // starts at its last preceding vertex, including coincident samples.
  const first = new Uint32Array(Math.floor(length) + 1)
  let index = 0

  for (let metre = 0; metre < first.length; metre++) {
    while (index < count - 1 && points[index + 1].s <= metre) index++
    first[metre] = index
  }

  return {
    length,
    closed: false,
    distanceAt(d: number) {
      const f = Math.max(
        0,
        Math.min(count, ((d - start) / (end - start)) * count),
      )

      const i = Math.min(count - 1, Math.floor(f))

      return points[i].s + (f - i) * (points[i + 1].s - points[i].s)
    },
    at(d: number) {
      let lo = d >= length ? count - 1 : d >= 0 ? first[Math.floor(d)] : 0

      while (lo < count - 1 && points[lo + 1].s <= d) lo++

      const a = points[lo],
        b = points[lo + 1]

      const f = (d - a.s) / (b.s - a.s || 1)

      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        h: a.h + (b.h - a.h) * Math.max(0, Math.min(1, f)),
      }
    },
  }
}
