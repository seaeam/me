import { Group } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { courtAxes } from './court'

export function spectatorStand(field, elevation) {
  const group = new Group()

  if (!field.use.includes('soccer')) return group

  const { point, ab, bc } = courtAxes(field.frame)

  const span = Math.max(ab, bc),
    width = Math.min(ab, bc)

  const west = point(0.5, 0)[0] < point(0.5, 1)[0] ? 0 : 1
  const taiji = field.name === '太极运动场'

  const tiers = new Part(),
    canopy = new Part(),
    aisles = new Part()

  const platform = new Part(),
    seats = new Part()

  function build(edge, rows, covered) {
    const at = (x, y, z) => {
      const xy = point(x / span, edge + ((1 - 2 * edge) * y) / width)

      return W(...xy, elevation(...xy) + z)
    }

    function deck(part, x1, x2, y1, y2, h1, h2, tone = 'deck') {
      const q = [at(x1, y1, h1), at(x2, y1, h1), at(x2, y2, h2), at(x1, y2, h2)]

      part.poly(tone, q)
      part.seg(part === seats || part === tiers ? 'detail' : 'line', q[0], q[1])
    }

    const x0 = (covered ? 0.12 : 0.13) * span,
      x1 = span - x0

    const halfStage = (x1 - x0) * (taiji ? 1 / 14 : 0.18)

    const aisleInset = taiji ? 0.6 : 0

    const left = span / 2 - halfStage + aisleInset,
      right = span / 2 + halfStage - aisleInset

    const pitch = 0.82,
      rise = 0.34,
      front = 1.2 + rows * pitch

    const replaced = taiji ? 4 : rows

    const rear = front - replaced * pitch,
      stageHeight = 0.3 + replaced * rise

    const high = rows * rise + 3.4

    // The six stair aisles divide the covered Taiji stand into seven blocks.
    const stairs =
      covered && taiji
        ? Array.from({ length: 6 }, (_, i) => x0 + ((i + 1) * (x1 - x0)) / 7)
        : covered
          ? [left - 0.6, right + 0.6]
          : Array.from({ length: 5 }, (_, i) => x0 + ((i + 1) * (x1 - x0)) / 6)

    for (let i = 0; i < rows; i++) {
      const y = front - i * pitch,
        z = 0.3 + i * rise

      const spans =
        covered && i < replaced
          ? [
              [x0, left],
              [right, x1],
            ]
          : [[x0, x1]]

      for (const [a, b] of spans) {
        deck(tiers, a, b, y, y - pitch, z, z)
        deck(tiers, a, b, y, y, Math.max(0, z - rise), z, 'body')
      }

      for (const x of stairs) {
        deck(
          aisles,
          x - 0.6,
          x + 0.6,
          y - pitch / 2,
          y - pitch,
          z + rise / 2,
          z + rise / 2,
        )
        deck(
          aisles,
          x - 0.6,
          x + 0.6,
          y - pitch / 2,
          y - pitch / 2,
          z,
          z + rise / 2,
          'body',
        )
      }

      if (taiji && covered)
        for (let x = x0 + 0.35; x < x1 - 0.35; x += 0.54) {
          if (stairs.some((s) => Math.abs(x - s) < 0.9)) continue
          if (i < replaced && x > left && x < right) continue

          // A short mounting bracket fixes each shell to its concrete tread.
          seats.poly('body', [
            at(x - 0.1, y - 0.46, z),
            at(x + 0.1, y - 0.46, z),
            at(x + 0.1, y - 0.46, z + 0.24),
            at(x - 0.1, y - 0.46, z + 0.24),
          ])
          deck(
            seats,
            x - 0.22,
            x + 0.22,
            y - 0.22,
            y - 0.56,
            z + 0.24,
            z + 0.24,
            'body',
          )
          deck(
            seats,
            x - 0.22,
            x + 0.22,
            y - 0.56,
            y - 0.6,
            z + 0.24,
            z + 0.5,
            'deck',
          )
        }
    }

    if (!covered) return

    // The Taiji photograph shows seats behind the platform. At Fenghua the
    // platform extends to the rear wall and only this central bay has a roof.
    deck(platform, left, right, front, rear, stageHeight, stageHeight)
    deck(platform, left, right, front, front, 0, stageHeight, 'body')
    for (const x of [left, right])
      platform.poly('body', [
        at(x, rear, 0),
        at(x, front, 0),
        at(x, front, stageHeight),
        at(x, rear, stageHeight),
      ])

    const ca = taiji ? x0 : left,
      cb = taiji ? x1 : right

    const eave = front + 0.75
    const tip = taiji ? high + 0.25 : high

    deck(canopy, ca, cb, 0.5, eave, high, tip)
    deck(canopy, ca, cb, eave, eave, tip - 0.22, tip, 'body')

    if (!taiji) deck(platform, left, right, 1.2, 1.2, stageHeight, high, 'body')

    const bays = Math.max(1, Math.round((cb - ca) / 10))

    for (let i = 0; i <= bays; i++) {
      const x = ca + 0.25 + ((cb - ca - 0.5) * i) / bays

      deck(canopy, x - 0.14, x + 0.14, 1, 1, 0, high, 'body')
      if (taiji) {
        canopy.seg('line', at(x, 1, high - 1), at(x, eave, tip - 0.22))
        canopy.seg('detail', at(x, 1, high), at(x, front / 2, high - 0.56))
      }
    }
  }

  build(taiji ? west : 1 - west, taiji ? 10 : 5, true)
  if (taiji) build(1 - west, 5, false)

  group.add(
    tiers.build('seating-tiers'),
    canopy.build('canopy'),
    aisles.build('aisles'),
    platform.build('rostrum'),
  )
  if (taiji) group.add(seats.build('grandstand-seats'))

  return group
}
