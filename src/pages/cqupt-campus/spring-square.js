import { Group, Matrix4 } from 'three'
import {
  Part,
  v3,
} from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import {
  crown,
  yaw,
} from '../post/components/factory-yard/vendor/yard/world/ground'
import { beam } from '../post/components/factory-yard/vendor/yard/models/works'
import { contains } from './footprint'
import { terraceOutline, treeWellOutline } from './spring-square-layout'

function ginkgo(trees, x, y, base, size, angle) {
  const z = (h) => base + h * size

  const at = (offset, h) => [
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

function treeWell(part, x, y, elevation) {
  const corners = treeWellOutline([x, y]).map(([u, v]) =>
    W(u, v, elevation(u, v) + 0.024),
  )

  part.poly('grass', corners)
  for (let i = 0; i < 4; i++)
    part.seg('detail', corners[i], corners[(i + 1) % 4])
}

// The low platform is seen from the side in the Redrock welcome photograph.
// The last three treads face the paved walk. Their dimensions are estimated.
export function squareFurniture(square, elevation) {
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
    platform.build('plaza-steps'),
    trees.build('ginkgo-grove'),
    wells.build('tree-wells'),
  )

  return group
}
