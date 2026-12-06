import type { Vector3Tuple } from 'three'
import { Group } from 'three'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'

function guard(p: Part, a: Vector3Tuple, b: Vector3Tuple) {
  const span = Math.hypot(b[0] - a[0], b[1] - a[1])
  const posts = Math.max(1, Math.ceil(span / 1.25))

  for (let i = 0; i <= posts; i++) {
    const [x, y, z] = a.map((v, j) => v + ((b[j] - v) * i) / posts)

    p.seg('detail', W(x, y, z), W(x, y, z + 1.02))
  }

  for (const rise of [0.54, 1.02])
    p.seg(
      rise > 1 ? 'line' : 'detail',
      W(a[0], a[1], a[2] + rise),
      W(b[0], b[1], b[2] + rise),
    )
}

function flight(
  stairs: Part,
  rails: Part,
  x: number,
  foot: number,
  head: number,
  lo: number,
  hi: number,
  count: number,
) {
  const tread = (foot - head) / count,
    rise = (hi - lo) / count

  for (let i = 0; i < count; i++) {
    const y = foot - i * tread,
      z = lo + (i + 1) * rise

    const leading = W(x, y, z),
      end = W(x + 1.12, y, z)

    stairs.poly('deck', [
      leading,
      end,
      W(x + 1.12, y - tread, z),
      W(x, y - tread, z),
    ])
    stairs.poly('body', [
      leading,
      W(x, y, z - rise),
      W(x + 1.12, y, z - rise),
      end,
    ])
    stairs.seg('detail', leading, end)
  }

  for (const side of [x + 0.035, x + 1.085]) {
    beam(
      stairs,
      [side, foot, lo + 0.08],
      [side, head, hi - 0.075],
      0.105,
      'n',
      0.2,
    )
    guard(rails, [side, foot, lo + 0.08], [side, head, hi])
  }
}

// The shore is local y = 0. Both noses project over the water and all
// foundations, stairs and their landings remain behind this line.
export function divingTower(waterBelowDeck: number) {
  const group = new Group()

  group.name = 'pool-diving-tower'

  const supports = new Part(),
    stairs = new Part(),
    decks = new Part(),
    rails = new Part()

  const low = 3 - waterBelowDeck,
    high = 5 - waterBelowDeck

  for (const [x, height] of [
    [0.86, low],
    [-0.86, high],
  ]) {
    supports.box(x - 0.5, 0.15, 0, 1, 1.35, 0.16)
    supports.box(x - 0.24, 0.43, 0.16, 0.48, 0.78, height - 0.36)
    supports.box(x - 0.43, 0.26, height - 0.33, 0.86, 1.13, 0.16)
  }

  supports.box(-1.55, 2.95, 0, 0.42, 0.55, low - 0.17)
  supports.box(1.13, 2.95, 0, 0.42, 0.55, low - 0.17)

  // An intermediate landing gives access to the lower platform and the
  // second flight without making divers cross either run-up.
  decks.box(-1.59, 2.65, low - 0.19, 3.18, 1.07, 0.19)
  for (const [x, width, nose, back, h] of [
    [0.19, 1.38, 2.22, 2.65, low],
    [-1.57, 1.38, 3.15, 0.4, high],
  ]) {
    decks.box(x, -nose, h - 0.2, width, back + nose, 0.2)
    decks.box(x, -nose, h - 0.04, width, 0.21, 0.043, 'k')
    // Sloping concrete haunch under the cantilever.
    decks.extrude(
      [
        [x + 0.13, -nose + 0.46, h - 0.2],
        [x + 0.13, 0.74, h - 0.2],
        [x + 0.13, 0.74, h - 0.78],
      ],
      [width - 0.26, 0, 0],
    )
    for (const side of [x + 0.04, x + width - 0.04])
      guard(rails, [side, back, h], [side, -0.62, h])
  }

  guard(rails, [-1.55, 3.68, low], [-1.55, 2.67, low])
  guard(rails, [1.55, 2.67, low], [1.55, 3.68, low])
  guard(rails, [-1.55, 3.68, low], [0.28, 3.68, low])
  flight(stairs, rails, 0.32, 7.15, 3.71, 0, low, 16)
  flight(stairs, rails, -1.45, 2.66, 0.39, low, high, 11)
  group.add(
    supports.build('pool-diving-supports'),
    stairs.build('pool-diving-stairs'),
    decks.build('pool-diving-platforms'),
    rails.build('pool-diving-rails'),
  )

  return group
}
