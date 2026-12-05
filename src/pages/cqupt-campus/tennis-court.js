import { Group } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'

// ITF Rule 1. The court's long axis runs from baseline to baseline.
export function outdoorTennis(field, elevation) {
  const paint = new Part(),
    posts = new Part(),
    tape = new Part(),
    mesh = new Part()

  const singles = 8.23 / 2,
    doubles = 10.97 / 2,
    baseline = 23.77 / 2

  const post = doubles + 0.914

  const stripe = (x, y, xx, yy) =>
    paint.seg('line', W(x, y, 0.035), W(xx, yy, 0.035))

  for (const x of [-doubles, -singles, singles, doubles])
    stripe(x, -baseline, x, baseline)

  for (const side of [-1, 1]) {
    stripe(-doubles, side * baseline, doubles, side * baseline)
    stripe(-singles, side * 6.4, singles, side * 6.4)
    stripe(0, side * baseline, 0, side * (baseline - 0.1))
    posts.cylZ(side * post, 0, 0, 0.042, 1.07, 8)
  }

  stripe(0, -6.4, 0, 6.4)

  const height = (x) => 0.914 + (1.07 - 0.914) * (x / post) ** 2
  // Keep the top tape and centre strap distinct from the mesh in the line drawing.
  const divisions = 160

  for (let i = 0; i < divisions; i++) {
    const x = post * ((2 * i) / divisions - 1),
      next = post * ((2 * (i + 1)) / divisions - 1)

    const top = height(x),
      end = height(next)

    tape.seg('line', W(x, 0, top), W(next, 0, end))
    mesh.seg('detail', W(x, 0, 0.025), W(x, 0, top))
    for (let row = 1; row <= 10; row++)
      mesh.seg(
        'detail',
        W(x, 0, (row * top) / 11),
        W(next, 0, (row * end) / 11),
      )
  }

  mesh.seg('line', W(0, 0, 0), W(0, 0, height(0)))

  const [nw, ne, se, sw] = field.frame

  const angle = Math.atan2(
    nw[0] + ne[0] - sw[0] - se[0],
    sw[1] + se[1] - nw[1] - ne[1],
  )

  const group = new Group()

  for (const [name, template] of [
    ['tennis-markings', paint],
    ['tennis-posts', posts],
    ['tennis-mesh', mesh],
    ['tennis-tapes', tape],
  ]) {
    const batch = new Part()

    for (const center of field.tennisCenters)
      batch.put(template, ...center, angle, elevation(...center))

    group.add(batch.build(name))
  }

  return group
}
