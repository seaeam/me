import type { Vector3Tuple } from 'three'
import type { Coordinate } from '../../kernel/geo-types'
import type { Elevation } from '../../kernel/model-types'
import { halfDoor, doorHead } from '../buildings/visit-room'
import { doorFraction } from '../../kernel/library-courtyard'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import {
  W,
  plane,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'

// Use a south-facing edge for a simple footprint without a mapped courtyard.
export function libraryEdge(ring: Coordinate[]) {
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

export function libraryFront(
  a: Coordinate,
  b: Coordinate,
  base: number,
  roof: number,
  top: number,
  ground: Elevation,
  open = false,
) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]

  const width = Math.hypot(dx, dy),
    ux = dx / width,
    uy = dy / width

  const height = roof - base,
    rise = top - roof

  const p = new Part()

  const at = (u: number, depth: number, z: number): Vector3Tuple => [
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

  const middle = width * doorFraction
  const lintel = open ? height - doorHead : height

  p.fill2(front, 0, 0, width, lintel, 'glass')
  if (open) {
    p.fill2(front, 0, lintel, middle - halfDoor, doorHead, 'glass')
    p.fill2(
      front,
      middle + halfDoor,
      lintel,
      width - middle - halfDoor,
      doorHead,
      'glass',
    )
  }

  for (let col = 0; col < cols; col++) {
    const u = (col * width) / cols

    p.draw(
      front,
      [u, 0, u, Math.abs(u - middle) < halfDoor ? lintel : height],
      col % 3 ? 'detail' : 'line',
      0.06,
    )
  }

  for (let row = 0; row < 3; row++) {
    const v = (row * height) / 3
    const bay = width / cols

    // A reading room shows through adjacent bays, behind the mullions.
    for (let col = (row * 2) % cols; col < cols; col += 7)
      if (
        !open ||
        row !== 2 ||
        (col + 2) * bay <= middle - halfDoor ||
        col * bay >= middle + halfDoor
      )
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
    for (const y of [v, v + height / 6]) {
      const bar =
        y > lintel
          ? [0, y, middle - halfDoor, y, middle + halfDoor, y, width, y]
          : [0, y, width, y]

      p.draw(front, bar, 'detail', 0.09)
    }
  }

  const left = width * 0.45,
    right = width * 0.8,
    depth = Math.min(4.8, width * 0.07)

  const [px, py] = at(middle, 0, 0)
  const plaza = ground(px, py)
  const canopy = plaza + (roof - plaza) * 0.46
  const sill = open ? height : roof - plaza
  const glazing = width * 0.2

  const head = sill - doorHead
  const transom = roof - canopy

  p.fill2(
    front,
    middle - glazing / 2,
    transom,
    glazing,
    head - transom,
    'glass',
    0.12,
  )
  for (const side of [-1, 1]) {
    const first = side === -1 ? middle - glazing / 2 : middle + halfDoor
    const span = glazing / 2 - halfDoor

    if (span <= 0) continue

    p.fill2(front, first, head, span, doorHead, 'glass', 0.12)
    p.rect2(front, first, head, span, doorHead, 'line', 0.14)
    p.draw(
      front,
      [first + span / 2, head, first + span / 2, sill],
      'detail',
      0.15,
    )
  }

  if (!open) {
    p.fill2(
      front,
      middle - halfDoor,
      head,
      halfDoor * 2,
      doorHead,
      'glass',
      0.12,
    )
    p.draw(front, [middle, head, middle, sill], 'detail', 0.15)
  }

  p.rect2(
    front,
    middle - glazing / 2,
    transom,
    glazing,
    head - transom,
    'line',
    0.14,
  )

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
