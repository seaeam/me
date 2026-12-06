import type { LightBoundary } from '../campus-lighting'
import type { SpringSquare } from './spring-square-layout'
import type { Elevation } from '../../kernel/model-types'
import type { Vector3Tuple } from 'three'
import { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'
import { terraceOutline, terraceSeatWings } from './spring-square-layout'
import { contains } from '../../kernel/footprint'
import { lightPools } from '../campus-lighting'

function foldedLeaf(
  part: Part,
  stem: Vector3Tuple,
  heading: number,
  scale: number,
) {
  const [x, y, z] = stem

  const c = Math.cos(heading),
    s = Math.sin(heading)

  // The central notch splits the fan. Alternate folds give the two faces
  // different silhouettes when the visitor rotates the map.
  const rim = [
    [-1.55, 0.83],
    [-1.45, 1.24],
    [-1.03, 1.66],
    [-0.48, 1.83],
    [-0.12, 1.72],
    [0, 1.49],
    [0.24, 1.76],
    [0.75, 1.83],
    [1.22, 1.57],
    [1.54, 1.13],
    [1.55, 0.85],
  ]

  const top = rim.map(([u, h], i) => {
    const fold = 0.21 * (1 - (u * u) / 3) + (i % 2) * 0.17

    return W(
      x + scale * (u * c - fold * s),
      y + scale * (u * s + fold * c),
      z + h * scale,
    )
  })

  const foot = W(...stem)

  for (let i = 1; i < top.length; i++) {
    part.tri(i % 2 ? 'deck' : 'kod', foot, top[i - 1], top[i])
    part.seg('line', top[i - 1], top[i])
    if (i % 2 || i === top.length - 1) part.seg('line', foot, top[i])
  }

  part.seg('line', foot, top[0])
}

export function ginkgoSculpture(square: SpringSquare, elevation: Elevation) {
  const [x, y] = square.terraceCenter
  const p = new Part()

  p.box(-2.2, -1.12, 0, 4.4, 2.24, 0.15)
  p.box(-1.85, -0.85, 0.15, 3.7, 1.7, 0.65, 'k')
  p.box(-1.94, -0.91, 0.8, 3.88, 1.82, 0.1)

  const root = [-0.2, 0, 0.9],
    joint = [0.02, -0.05, 1.55]

  const tall: Vector3Tuple = [0.73, 0.09, 3.06],
    low: Vector3Tuple = [-0.9, -0.03, 2.01]

  beam(p, root, joint, 0.24, 'k')
  beam(p, joint, tall, 0.21, 'k')
  beam(p, joint, low, 0.17, 'k')
  foldedLeaf(p, tall, -0.84, 1.57)
  foldedLeaf(p, low, 0.12, 1.22)

  const sculpture = p.build('ginkgo-sculpture')

  sculpture.position.copy(W(x - 4.8, y, elevation(x, y) + 0.45))

  return sculpture
}

export function terraceSeating(square: SpringSquare, elevation: Elevation) {
  const seating = new Group()

  seating.name = 'terrace-seating'
  for (const [a, b, , d] of terraceSeatWings(square)) {
    const [x, y] = a
    const side = Math.sign(d[1] - y)
    const part = new Part()
    const length = (b[0] - x) / 3

    for (let i = 0; i < 3; i++) {
      const left = x + i * length,
        right = left + length - 0.07

      const base = Math.max(elevation(left, y), elevation(right, d[1]))

      const foot =
        Math.min(elevation(left, d[1]), elevation(right, y), base) - 0.3

      part.box(
        left,
        Math.min(y, d[1]),
        foot,
        right - left,
        1.6,
        base - foot + 0.19,
      )
      part.box(
        left,
        Math.min(y + side * 0.69, d[1]),
        base + 0.19,
        right - left,
        0.91,
        0.23,
      )
      for (const offset of [0.83, 1.05, 1.27, 1.49])
        part.box(
          left + 0.07,
          y + side * offset - 0.085,
          base + 0.42,
          right - left - 0.14,
          0.17,
          0.06,
          'k',
        )

      part.box(
        left + 0.2,
        Math.min(y, y - side * 0.02),
        base + 0.085,
        0.24,
        0.02,
        0.041,
        'l',
      )
    }

    seating.add(part.build('stone-seat-wing'))
  }

  return seating
}

export function squareLights(
  square: SpringSquare,
  elevation: Elevation,
  boundary?: LightBoundary | null,
) {
  const [cx, cy] = square.terraceCenter
  const terrace = terraceOutline(square.terraceCenter, 2)
  const level = elevation(cx, cy) + 0.45

  const ground = (x: number, y: number) =>
    contains([x, y], terrace) ? level : elevation(x, y)

  const posts = [],
    fixtures = new Part()

  // Low lanterns mark the stair edges. The taller lamps throw light from
  // inside the planting beds onto the garden walk, away from the stage.
  for (const [dx, dy, height, heading] of [
    [3.25, -3.45, 1.05, -0.15],
    [3.25, 3.45, 1.05, 0.15],
    [23, -5, 3.25, Math.PI],
    [36, 12, 3.25, -Math.PI / 2],
  ]) {
    const x = cx + dx,
      y = cy + dy

    if (!contains([x, y], square.rings[0])) continue

    const base = ground(x, y)

    fixtures.box(x - 0.2, y - 0.2, base, 0.4, 0.4, 0.14)
    fixtures.box(x - 0.1, y - 0.1, base + 0.14, 0.2, 0.2, height - 0.4, 'k')
    fixtures.box(
      x - 0.18,
      y - 0.18,
      base + height - 0.26,
      0.36,
      0.36,
      0.25,
      'l',
    )
    fixtures.box(x - 0.23, y - 0.23, base + height - 0.01, 0.46, 0.46, 0.08)
    posts.push([x, y, Math.cos(heading), Math.sin(heading)])
  }

  const light = lightPools(posts, ground, boundary, {
    offset: 3.3,
    across: 6,
    along: 4.4,
  })

  light.name = 'square-light-pools'

  return { fixtures: fixtures.build('square-lanterns'), light }
}
