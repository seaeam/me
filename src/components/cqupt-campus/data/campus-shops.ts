import type { Coordinate } from '../kernel/geo-types'
import type { CampusBuilding } from '../kernel/model-types'
import type { besideStair } from '../world/buildings/stairs'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { standingVisit } from '../sim/activities/indoor-task'
import { contains } from '../kernel/model'

export function shopCustomer(
  [cx, cy]: Coordinate,
  h: number,
  w: number,
  d: number,
  z = 0,
) {
  const point = (x: number, y: number): Coordinate => [
    cx + x * Math.cos(h) - y * Math.sin(h),
    cy + x * Math.sin(h) + y * Math.cos(h),
  ]

  const till = d / 2 - 1.36

  return {
    ...standingVisit(
      [point(0.2, -d / 2 + 1.1), point(0.2, till), point(w / 2 - 0.91, till)],
      [h - Math.PI / 2, h + Math.PI / 2],
      ['choosingGroceries', 'checkingOut'],
      0,
      z,
    ),
    name: '超市顾客',
    english: 'Shopper',
  }
}

export function shopFittings(w: number, d: number) {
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
export function mezzanineShop(
  place: Pick<CampusBuilding, 'rings'>,
  stairs: Parameters<typeof besideStair>[0],
  base: number,
) {
  const { x, y, length, width, storey } = stairs

  const left = x + length,
    right = left + 4.8

  const low = y + width / 2 - 2.6,
    high = low + 5.2

  const corners: Coordinate[] = [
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

  const hole: Coordinate[] = [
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

  const center: Coordinate = [(left + right) / 2, (low + high) / 2]

  const fittings = new Part().put(
    shopFittings(high - low, right - left),
    ...center,
    Math.PI / 2,
    base + storey / 2,
  )

  const packing = new Part()
  // Place the counter along the wall opposite the fridge, before the till.
  // Shoppers can still walk straight from the shared half landing to the shelves.
  const cx = (high - low) / 2 - 0.52

  packing.box(cx - 0.29, -0.87, 0.82, 0.58, 1.54, 0.065)
  for (const sy of [-0.8, 0.54])
    for (const sx of [-0.23, 0.17])
      packing.box(cx + sx, sy, 0, 0.065, 0.065, 0.82)

  for (let i = 0; i < 3; i++) {
    const bx = cx - 0.22,
      by = -0.74,
      bz = 0.885 + i * 0.075

    packing.box(bx, by, bz, 0.44, 0.48, 0.035)
    for (const dx of [0, 0.405])
      packing.box(bx + dx, by, bz + 0.035, 0.035, 0.48, 0.135, 'g')

    for (const dy of [0, 0.445])
      packing.box(bx, by + dy, bz + 0.035, 0.44, 0.035, 0.135, 'g')
  }

  const shop = fittings.build('convenience-store')

  shop.add(
    new Part()
      .put(packing, ...center, Math.PI / 2, base + storey / 2)
      .build('mezzanine-packing-counter'),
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
    fittings: shop,
    shopper: shopCustomer(
      center,
      Math.PI / 2,
      high - low,
      right - left,
      storey / 2,
    ),
    rail: rail.build('gallery-rail'),
  }
}
