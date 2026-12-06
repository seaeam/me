import type { SpringSquare } from './spring-square-layout'
import type { Elevation } from '../../kernel/model-types'
import { Group, Matrix4 } from 'three'
import {
  Part,
  v3,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import {
  crown,
  yaw,
} from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'
import { slattedBench } from '../interiors/arrival-furniture'
import { contains } from '../../kernel/footprint'
import { plazaPaving } from './plaza-paving'
import { ginkgoSculpture, terraceSeating } from './plaza-terrace'
import { terraceOutline, treeWellOutline } from './spring-square-layout'

function ginkgo(
  trees: Part,
  x: number,
  y: number,
  base: number,
  size: number,
  angle: number,
) {
  const z = (h: number) => base + h * size

  const at = (offset: number, h: number) => [
    x + Math.cos(angle) * offset * size,
    y + Math.sin(angle) * offset * size,
    z(h),
  ]

  trees.box(
    x - 0.17 * size,
    y - 0.17 * size,
    base,
    0.34 * size,
    0.34 * size,
    4.7 * size,
  )
  for (const side of [-1, 1]) {
    const end = at(side * 1.15, 3.9 + side * 0.15)

    beam(trees, at(0, 2.1), end, 0.16 * size, 'n')
    trees.geo(
      crown,
      new Matrix4().compose(
        W(end[0], end[1], end[2] + 0.65 * size),
        yaw(angle + side),
        v3(1.5 * size, 1.65 * size, 1.5 * size),
      ),
    )
  }

  trees.geo(
    crown,
    new Matrix4().compose(
      W(x, y, z(5.65)),
      yaw(angle),
      v3(1.65 * size, 2.25 * size, 1.65 * size),
    ),
  )
}

function treeWell(part: Part, x: number, y: number, elevation: Elevation) {
  const corners = treeWellOutline([x, y]).map(([u, v]) =>
    W(u, v, elevation(u, v) + 0.024),
  )

  part.poly('grass', corners)
  for (let i = 0; i < 4; i++)
    part.seg('detail', corners[i], corners[(i + 1) % 4])
}

function gardenSeating(square: SpringSquare, elevation: Elevation) {
  const seating = new Group()

  seating.name = 'grove-seating'

  const bins = new Part()

  // These two mapped lawn edges face one another across the through walk.
  for (const [i, edge] of [5, 1].entries()) {
    const lawn = square.lawns[i]

    if (!lawn?.[edge + 1]) continue

    const [a, b] = lawn.slice(edge, edge + 2)
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

    const nx = -Math.sin(angle),
      ny = Math.cos(angle)

    const side = contains([mid[0] + nx, mid[1] + ny], lawn) ? 1 : -1

    const x = mid[0] + side * 0.7 * nx,
      y = mid[1] + side * 0.7 * ny

    const bench = slattedBench('garden-bench')

    bench.position.set(x, elevation(x, y), y)
    bench.rotation.y = -angle + (side === 1 ? 0 : Math.PI)
    seating.add(bench)

    if (i === 0) {
      for (const offset of [2.2, 2.78]) {
        const u = x + offset * Math.cos(angle),
          v = y + offset * Math.sin(angle)

        const z = elevation(u, v)

        bins.box(u - 0.23, v - 0.22, z, 0.46, 0.44, 0.81, 'k')
        bins.box(u - 0.25, v - 0.24, z + 0.81, 0.5, 0.48, 0.075)
        bins.box(u - 0.15, v - 0.246, z + 0.55, 0.3, 0.018, 0.13, 'g')
      }
    }
  }

  return [seating, bins.build('plaza-recycling')]
}

// The low platform is seen from the side in the Redrock welcome photograph.
// The last three treads face the paved walk. Their dimensions are estimated.
export function squareFurniture(square: SpringSquare, elevation: Elevation) {
  const group = new Group()
  const platform = new Part()
  const trees = new Part()
  const wells = new Part()
  const [x, y] = square.terraceCenter
  const base = elevation(x, y)

  for (let i = 0; i < 3; i++) {
    const bottom = base + i * 0.15

    platform.extrude(
      terraceOutline(square.terraceCenter, i).map(([u, v]) => [u, v, bottom]),
      [0, 0, 0.15],
      'n',
      { seams: false },
    )
  }

  for (let offset = -7; offset < 5; offset += 2.4)
    platform.seg(
      'detail',
      W(x + offset, y - 4.4, base + 0.452),
      W(x + offset, y + 4.4, base + 0.452),
    )

  for (const [i, point] of square.grove.entries()) {
    const [u, v] = point

    if (!square.lawns.some((lawn) => contains(point, lawn)))
      treeWell(wells, u, v, elevation)

    ginkgo(trees, u, v, elevation(u, v), 1.15 + (i % 4) * 0.12, i * 2.4)
  }

  group.add(
    ...plazaPaving(square, elevation),
    platform.build('plaza-steps'),
    ginkgoSculpture(square, elevation),
    terraceSeating(square, elevation),
    trees.build('ginkgo-grove'),
    wells.build('tree-wells'),
    ...gardenSeating(square, elevation),
  )

  return group
}
