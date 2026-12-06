import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { standingVisit } from '../../sim/activities/indoor-task'
import type {
  AddParts,
  Fits,
  LayoutContext,
} from '../buildings/interior-layout-types'
import type { RoomRectangle } from '../buildings/room-types'

// The entrance bay contains the staffed till and the shopper's existing route.
export function marketEntrance(width: number) {
  const p = new Part()
  const edge = width / 2

  p.box(-edge + 0.3, -edge + 0.2, 0, width - 0.6, 0.62, 0.76)
  for (let x = -edge + 0.5; x < edge - 1; x += 1.1)
    p.box(x, -edge + 0.25, 0.76, 0.86, 0.42, 0.32, 's')

  p.box(edge - 1.65, edge - 0.85, 0, 1.45, 0.65, 0.87)
  p.box(edge - 1.14, edge - 0.72, 0.87, 0.42, 0.21, 0.29, 'k')

  return p
}

function groceryShelf(bulk: boolean) {
  const p = new Part()

  p.box(-0.08, -3.5, 0, 0.16, 7, bulk ? 1.16 : 1.67)
  for (const y of [-3.55, 3.43]) p.box(-0.7, y, 0, 1.4, 0.12, bulk ? 1.0 : 1.43)

  for (const z of bulk ? [0.15, 0.81] : [0.15, 0.65, 1.15]) {
    p.box(-0.72, -3.55, z, 1.44, 7.1, 0.09)
    for (const x of [-0.64, 0.12])
      for (let bay = 0; bay < 5; bay++) {
        const y = -3.3 + bay * 1.35
        const tall = (bay + (x > 0 ? 1 : 0)) % 3 === 0

        if (bulk) {
          p.box(x, y, z + 0.09, 0.52, 1.09, 0.23, 's', { seams: false })
          p.box(x + 0.03, y + 0.05, z + 0.32, 0.46, 0.99, 0.2, 's', {
            seams: false,
          })
        } else {
          p.box(
            x,
            y,
            z + 0.09,
            0.52,
            tall ? 0.89 : 1.13,
            tall ? 0.39 : 0.27,
            tall ? 's' : 'g',
            { seams: false },
          )
        }
      }
  }

  return p
}

function produceIsland() {
  const p = new Part()

  p.box(-0.86, -1.78, 0, 1.72, 3.56, 0.64)
  p.box(-1.05, -2.05, 0.64, 2.1, 4.1, 0.13, 's')
  for (const side of [-1, 1])
    for (let crate = 0; crate < 3; crate++) {
      const x = side * 0.49,
        y = (crate - 1) * 1.28

      p.box(x - 0.45, y - 0.56, 0.77, 0.9, 1.12, 0.12, 's')
      for (const dx of [-0.18, 0.18])
        for (const dy of [-0.29, 0.22])
          p.cylZ(x + dx, y + dy, 0.89, 0.19, 0.2, 7, crate % 2 ? 'gs' : 's')
    }

  return p
}

function refrigerator() {
  const p = new Part()

  p.box(-2.2, -0.6, 0, 4.4, 1.2, 2.08)
  for (let door = 0; door < 4; door++) {
    const x = -2.15 + door * 1.07

    p.box(x, 0.6, 0.24, 1.04, 0.06, 1.62, 'w')
    p.box(x + 0.12, 0.66, 0.87, 0.06, 0.07, 0.42, 'k')
  }

  p.box(-2.2, -0.6, 1.95, 4.4, 1.29, 0.2)

  return p
}

function frozenCase() {
  const p = new Part()

  p.box(-2, -0.85, 0, 4, 1.7, 0.88)
  for (const x of [-1.91, 0.04]) {
    p.box(x, -0.76, 0.88, 1.87, 1.52, 0.07, 'g')
    p.box(x + 0.84, 0.4, 0.95, 0.35, 0.07, 0.05, 'k')
  }

  return p
}

function checkout() {
  const p = new Part()

  p.box(-0.59, -2.06, 0, 1.18, 4.12, 0.84)
  p.box(-0.5, -1.93, 0.84, 1, 1.86, 0.07, 'k')
  p.box(-0.51, 0.05, 0.84, 1.02, 0.58, 0.09, 'g')
  p.box(0.22, 0.46, 0.91, 0.17, 0.18, 0.3)
  p.box(-0.06, 0.41, 1.2, 0.65, 0.13, 0.45, 'k')
  p.box(-0.52, 1.82, 0.84, 1.04, 0.13, 0.14)

  return p
}

// Each trip stays on one face of a fixture that actually fitted. Reserve
// the full travelled strip, including shoulder width, against other shoppers.
type Fixture = RoomRectangle & { name: string }

function stockAisle(
  fixtures: Fixture[],
  kind: string,
  nearX: number,
  nearY: number,
  side: number,
  fits: Fits,
) {
  const distance = (f: Fixture) => Math.hypot(f.x - nearX, f.y - nearY)

  const candidates = fixtures
    .filter((f) => f.name === kind)
    .sort((a, b) => distance(a) - distance(b))

  for (const f of candidates) {
    const wide = f.w > f.d
    const x = f.x + (wide ? 0 : side * (f.w / 2 + 0.78))
    const y = f.y + (wide ? side * (f.d / 2 + 0.78) : 0)
    const run = Math.max(f.w, f.d) - 1.1
    const w = wide ? run + 0.76 : 0.76
    const d = wide ? 0.76 : run + 0.76

    if (!fits(x, y, w, d, 0.5)) continue

    const dx = wide ? run / 2 : 0,
      dy = wide ? 0 : run / 2

    const facing = Math.atan2(f.y - y, f.x - x)

    return {
      x,
      y,
      w,
      d,
      facing,
      points: [
        [x - dx, y - dy],
        [x + dx, y + dy],
      ],
    }
  }
}

export function placeSupermarket({
  bounds,
  doorY,
  fits,
  addParts,
  reserved,
  angle,
  toWorld,
  people,
}: Pick<
  LayoutContext,
  'bounds' | 'fits' | 'reserved' | 'toWorld' | 'people'
> & { doorY: number; addParts: AddParts; angle: number }) {
  const { minX, maxX, minY, maxY } = bounds
  const frontHigh = doorY > (minY + maxY) / 2
  const fromFront = (depth: number) => (frontHigh ? maxY - depth : minY + depth)
  const depth = maxY - minY
  const fixtures: Fixture[] = []

  function place(
    name: string,
    part: Part,
    x: number,
    y: number,
    w: number,
    d: number,
    bearing = angle,
  ) {
    // Keep at least a metre beside the display as well as the previously
    // reserved shopper route, doorway approach and staircase landing.
    if (!fits(x, y, w + 2, d + 2, 1)) return

    addParts([[name, part]], x, y, bearing)
    reserved.push({ x, y, w, d })
    fixtures.push({ name, x, y, w, d })
  }

  const grocery = groceryShelf(false),
    staples = groceryShelf(true),
    produce = produceIsland(),
    till = checkout()

  const cold = refrigerator(),
    frozen = frozenCase()

  const centreX = (minX + maxX) / 2

  // Split the long runs into three banks. A full-width cross aisle between
  // banks links the entrance and both perimeter aisles to the central stair.
  for (const y of [21, 32.5, 44])
    for (let x = maxX - 5; x > minX + 3; x -= 4.8) {
      if (Math.abs(x - centreX) < 2.8) continue

      place(
        'grocery-aisles',
        x < centreX && y === 21 ? staples : grocery,
        x,
        fromFront(y),
        1.44,
        7.1,
      )
    }

  // Checkouts face the entrance. Low produce islands occupy the other half
  // of the front sales floor, with space for customers to circle each one.
  for (let x = minX + 9; x < centreX + 2; x += 4.3)
    place('checkout-lanes', till, x, fromFront(7), 1.18, 4.12)

  for (let x = centreX + 4; x < maxX - 3; x += 6.3)
    for (const y of [6, 13])
      place('produce-islands', produce, x, fromFront(y), 2.1, 4.1)

  for (let x = maxX - 5.5; x > minX + 4; x -= 7)
    place('frozen-food-cases', frozen, x, fromFront(depth - 9), 4, 1.7)

  for (let x = maxX - 5.4; x > minX + 4; x -= 5.8)
    place(
      'dairy-refrigerators',
      cold,
      x,
      fromFront(depth - 3.4),
      4.4,
      1.46,
      frontHigh ? angle : angle + Math.PI,
    )

  const towardsEntrance = frontHigh ? 1 : -1

  const roles: [string, number, number, number, string, string, boolean?][] = [
    ['grocery-aisles', 0.35, 21, -1, '杂货区顾客', 'Grocery shopper'],
    [
      'grocery-aisles',
      0.73,
      32.5,
      1,
      '日用品区顾客',
      'Household goods shopper',
    ],
    ['grocery-aisles', 0.33, 44, 1, '超市理货员', 'Shelf stocker', true],
    ['produce-islands', 0.8, 6, -1, '果蔬区顾客', 'Produce shopper'],
    [
      'frozen-food-cases',
      0.5,
      depth - 9,
      towardsEntrance,
      '冷冻区顾客',
      'Frozen food shopper',
    ],
    [
      'dairy-refrigerators',
      0.85,
      depth - 3.4,
      towardsEntrance,
      '冷藏区顾客',
      'Chilled food shopper',
    ],
  ]

  for (const [
    i,
    [kind, across, inward, side, name, english, staff],
  ] of roles.entries()) {
    const strip = stockAisle(
      fixtures,
      kind,
      minX + across * (maxX - minX),
      fromFront(inward),
      side,
      fits,
    )

    if (!strip) continue

    const facing = angle + strip.facing
    const points = strip.points.map(([x, y]) => toWorld(x, y))

    const actions = staff
      ? ['restockingShelf', 'checkingStock']
      : [
          kind === 'produce-islands' ? 'selectingProduce' : 'choosingGroceries',
          'readingFoodLabel',
        ]

    people.push({
      ...standingVisit(points, [facing, facing], actions, i * 3.1),
      kind: staff ? 'guest' : 'student',
      name,
      english,
      roomKind: 'shop',
    })
    reserved.push(strip)
  }
}
