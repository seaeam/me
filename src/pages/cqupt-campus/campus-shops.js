import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { contains } from './model'

export function shopFittings(w, d) {
  const p = new Part(),
    x = -w / 2,
    y = -d / 2

  // Wall shelves, a glazed drinks cabinet and a till leave an open central aisle.
  for (const z of [0.12, 0.58, 1.04, 1.5]) {
    p.box(x + 0.2, y + 0.18, z, w - 0.42, 0.43, 0.06)
    for (let dx = x + 0.31; dx < -x - 0.55; dx += 0.4)
      p.box(dx, y + 0.23, z + 0.06, 0.24, 0.29, 0.26, 'g')
  }

  for (const dx of [x + 0.2, -x - 0.29])
    p.box(dx, y + 0.18, 0, 0.07, 0.44, 1.75)

  p.box(x + 0.2, y + 0.81, 0, 0.65, 1.22, 1.74)
  p.box(x + 0.85, y + 0.88, 0.16, 0.04, 1.07, 1.45, 'g')
  p.box(-x - 1.51, -y - 0.85, 0, 1.28, 0.62, 0.88)
  p.box(-x - 0.99, -y - 0.7, 0.88, 0.32, 0.2, 0.24, 'k')

  // In a larger supermarket, two gondolas flank the main aisle.
  if (w >= 8) {
    for (const dx of [-w / 4, w / 4]) {
      for (const shelf of [0.15, 0.68, 1.21]) {
        p.box(dx - 0.35, -d / 4, shelf, 0.7, d / 2, 0.07)
        for (let dy = -d / 4 + 0.16; dy < d / 4 - 0.3; dy += 0.46)
          for (const side of [-0.28, 0.02])
            p.box(dx + side, dy, shelf + 0.07, 0.24, 0.31, 0.29, 'g')
      }

      p.box(dx - 0.04, -d / 4, 0, 0.08, d / 2, 1.38)
    }
  }

  // Three low walls and a glazed storefront face the public aisle.
  p.box(x, y, 0, w, 0.1, 1.2)
  for (const dx of [x, -x - 0.1]) p.box(dx, y, 0, 0.1, d, 1.2)

  for (const dx of [x, 0.8]) p.box(dx, -y - 0.1, 0, w / 2 - 0.8, 0.1, 1.12, 'g')

  return p
}

// The guide locates Jingxing between floors 2 and 3. The model opens the
// half landing onto a small shop, with an opening in the floor above it.
export function mezzanineShop(place, stairs, base) {
  const { x, y, length, width, storey } = stairs

  const left = x + length,
    right = left + 4.8

  const low = y + width / 2 - 2.6,
    high = low + 5.2

  const corners = [
    [right, low],
    [right, high],
    [left, high],
    [left, low],
  ]

  if (
    !corners.every(
      (p) =>
        contains(p, place.rings[0]) &&
        !place.rings.slice(1).some((h) => contains(p, h)),
    )
  )
    return null

  const hole = [
    [x, y],
    [left, y],
    [left, low],
    [right, low],
    [right, high],
    [left, high],
    [left, y + width],
    [x, y + width],
    [x, y],
  ]

  const platform = new Part()

  platform.box(left, low, base, right - left, high - low, storey / 2)

  const fittings = new Part().put(
    shopFittings(high - low, right - left),
    (left + right) / 2,
    (low + high) / 2,
    Math.PI / 2,
    base + storey / 2,
  )

  const rail = new Part()

  // Protect all five exposed edges on the floor above the half landing.
  for (let i = 2; i <= 6; i++) {
    const [ax, ay] = hole[i - 1],
      [bx, by] = hole[i]

    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 1.1)

    for (let j = 0; j <= steps; j++) {
      const t = j / steps

      rail.box(
        ax + (bx - ax) * t - 0.025,
        ay + (by - ay) * t - 0.025,
        base,
        0.05,
        0.05,
        1.05,
      )
    }

    for (const height of [0.55, 1.05])
      rail.box(
        Math.min(ax, bx) - 0.025,
        Math.min(ay, by) - 0.025,
        base + height,
        Math.abs(bx - ax) + 0.05,
        Math.abs(by - ay) + 0.05,
        0.045,
      )
  }

  return {
    corners,
    hole,
    level: 2.5,
    platform: platform.build('shop-platform'),
    fittings: fittings.build('convenience-store'),
    rail: rail.build('gallery-rail'),
  }
}
