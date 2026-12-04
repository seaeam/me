import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import {
  W,
  plane,
} from '../post/components/factory-yard/vendor/yard/kernel/iso'

// The long, plaza-facing edge of the mapped Digital Library runs west to east.
export function libraryEdge(ring) {
  let edge,
    south = -Infinity

  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1],
      b = ring[i]

    const dx = b[0] - a[0],
      dy = b[1] - a[1]

    const mid = (a[1] + b[1]) / 2

    if (Math.abs(dx) > 2 * Math.abs(dy) && mid > south) {
      south = mid
      edge = i
    }
  }

  return edge
}

export function libraryFront(a, b, base, roof, top, ground) {
  if (a[0] > b[0]) [a, b] = [b, a]

  const dx = b[0] - a[0],
    dy = b[1] - a[1]

  const width = Math.hypot(dx, dy),
    ux = dx / width,
    uy = dy / width

  const height = roof - base,
    rise = top - roof

  const p = new Part()

  const at = (u, depth, z) => [
    a[0] + u * ux - depth * uy,
    a[1] + u * uy + depth * ux,
    z,
  ]

  const front = plane(at(0, 0.08, roof), [ux, uy, 0], [0, 0, -1])

  // The photo shows a wedge above the glass, tallest at its left end.
  const end = width * 0.64

  const profile = [
    [0, 0],
    [end, 0],
    [end, rise * 0.07],
    [0, rise],
  ]

  p.extrude(
    profile.map(([u, z]) => at(u, 0.13, roof + z)),
    [uy * 0.38, -ux * 0.38, 0],
  )

  for (let u = 1.8; u < end; u += 1.8)
    p.draw(front, [u, 0, u, -rise * (1 - (0.93 * u) / end)], 'detail', 0.08)

  for (let z = 1.35; z < rise; z += 1.35)
    p.draw(
      front,
      [0, -z, Math.min(end, ((1 - z / rise) * end) / 0.93), -z],
      'detail',
      0.08,
    )

  p.text(
    front,
    '数字图书馆',
    width * 0.16,
    -rise * 0.33,
    Math.min(2.6, rise * 0.23),
    'ink',
    'middle',
    0.13,
  )
  p.text(
    front,
    'DIGITAL LIBRARY',
    width * 0.23,
    -rise * 0.1,
    Math.min(1.25, rise * 0.115),
    'ink',
    'middle',
    0.13,
  )

  const cols = Math.max(2, Math.round(width / 2.4))

  p.fill2(front, 0, 0, width, height, 'glass')
  for (let col = 0; col < cols; col++) {
    const u = (col * width) / cols

    p.draw(front, [u, 0, u, height], col % 3 ? 'detail' : 'line', 0.06)
  }

  for (let row = 0; row < 3; row++) {
    const v = (row * height) / 3
    const bay = width / cols

    // A reading room shows through adjacent bays, behind the mullions.
    for (let col = (row * 2) % cols; col < cols; col += 7)
      p.fill2(
        front,
        col * bay,
        v + 0.28,
        Math.min(2, cols - col) * bay,
        height / 3 - 0.28,
        'window',
        0.045,
      )

    p.fill2(front, 0, v, width, 0.28, 'body', 0.07)
    p.draw(
      front,
      [0, v, width, v, 0, v + height / 6, width, v + height / 6],
      'detail',
      0.09,
    )
  }

  const left = width * 0.45,
    right = width * 0.8,
    depth = Math.min(4.8, width * 0.07)

  const middle = (left + right) / 2
  const [px, py] = at(middle, 0, 0)
  const plaza = ground(px, py)
  const canopy = plaza + (roof - plaza) * 0.46
  const sill = roof - plaza
  const glazing = width * 0.2

  p.fill2(
    front,
    middle - glazing / 2,
    roof - canopy,
    glazing,
    canopy - plaza,
    'glass',
    0.12,
  )
  p.rect2(
    front,
    middle - glazing / 2,
    roof - canopy,
    glazing,
    canopy - plaza,
    'line',
    0.14,
  )
  for (let i = 0; i < 4; i++) {
    const u = middle - glazing / 2 + (i * glazing) / 4

    p.rect2(front, u, sill - 2.5, glazing / 4, 2.5, 'detail', 0.14)
    p.draw(
      front,
      [u + glazing / 8, sill - 2.5, u + glazing / 8, sill],
      'line',
      0.15,
    )
  }

  p.extrude(
    [
      at(left, 0.2, canopy),
      at(right, 0.2, canopy),
      at(right, depth, canopy),
      at(left, depth, canopy),
    ],
    [0, 0, 0.32],
  )
  for (const u of [left + 1.2, right - 1.2]) {
    const [x, y] = at(u, depth - 0.35, base)

    const footing = ground(x, y) - 0.12

    p.cylZ(x, y, footing, 0.25, canopy - footing, 10)
    p.seg(
      'line',
      W(...at((left + right) / 2, 0.35, canopy + height * 0.18)),
      W(...at(u, depth, canopy + 0.32)),
    )
  }

  return p.build('library-front')
}
