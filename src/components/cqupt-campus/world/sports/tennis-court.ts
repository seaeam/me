import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField, Elevation } from '../../kernel/model-types'
import { tennisCourtAngle } from '../../sim/activities/tennis-rally'
import { Group } from 'three'
import { bench } from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'

function changeoverArea(
  group: Group,
  field: CampusField,
  angle: number,
  elevation: Elevation,
) {
  const across = (p: Coordinate) =>
    p[0] * Math.cos(angle) + p[1] * Math.sin(angle)

  const courts = [...(field.tennisCenters ?? [])].sort(
    (a, b) => across(a) - across(b),
  )

  let widest = 0,
    centre: Coordinate | undefined

  for (let i = 1; i < courts.length; i++) {
    const a = courts[i - 1],
      b = courts[i],
      gap = across(b) - across(a)

    if (gap <= widest) continue

    widest = gap
    centre = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  }

  // Leave two metres beside each doubles side line and a clear walkway.
  if (!centre || widest < 10.97 + 6.2) return

  const tower = new Part(),
    seats = new Part()

  for (const side of [-1, 1]) {
    beam(tower, [0.46, side * 0.55, 0], [0.27, side * 0.34, 1.85], 0.065, 'n')
    beam(tower, [-0.43, side * 0.54, 0], [-0.3, side * 0.34, 1.81], 0.065, 'n')
    beam(tower, [-0.4, side * 0.5, 0.42], [0.37, side * 0.47, 1.43], 0.036, 'n')
  }

  for (let j = 0; j < 5; j++) {
    const frac = j / 5

    const x = 0.46 - 0.19 * frac,
      w = 0.51 - 0.19 * frac

    tower.box(x - 0.12, -w, 0.23 + j * 0.31, 0.18, w * 2, 0.045)
  }

  tower.box(-0.32, -0.37, 1.81, 0.68, 0.74, 0.1)
  tower.box(0.28, -0.38, 1.9, 0.07, 0.76, 0.45, 'g')
  tower.box(-0.35, -0.42, 2.12, 0.69, 0.05, 0.06)
  tower.box(-0.35, 0.37, 2.12, 0.69, 0.05, 0.06)
  for (const y of [-3.1, 3.1]) bench(seats, 0, y, 'w', 0)

  for (const [name, template] of [
    ['umpire-chair', tower],
    ['changeover-seats', seats],
  ]) {
    const batch = new Part()

    batch.put(template, ...centre, angle, elevation(...centre))
    group.add(batch.build(name))
  }
}

// ITF Rule 1. The court's long axis runs from baseline to baseline.
export function outdoorTennis(field: CampusField, elevation: Elevation) {
  if (!field.tennisCenters) {
    const net = new Part()

    for (const side of [-1, 1]) {
      net.box(side * 2.5 - 0.04, -0.04, 0, 0.08, 0.08, 0.84)
      net.box(side * 2.5 - 0.06, -0.23, 0, 0.12, 0.46, 0.04)
    }

    for (let i = -20; i <= 20; i++)
      net.seg('detail', W(i / 8, 0, 0.12), W(i / 8, 0, 0.8))

    for (let i = 0; i <= 5; i++)
      net.seg(
        i === 5 ? 'line' : 'detail',
        W(-2.5, 0, 0.12 + i * 0.136),
        W(2.5, 0, 0.12 + i * 0.136),
      )

    const batch = new Part()

    batch.put(
      net,
      ...field.center,
      tennisCourtAngle(field),
      elevation(...field.center),
    )

    return batch.build('practice-net')
  }

  const paint = new Part(),
    posts = new Part(),
    tape = new Part(),
    mesh = new Part()

  const singles = 8.23 / 2,
    doubles = 10.97 / 2,
    baseline = 23.77 / 2

  const post = doubles + 0.914

  const stripe = (x: number, y: number, xx: number, yy: number) =>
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

  const height = (x: number) => 0.914 + (1.07 - 0.914) * (x / post) ** 2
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

  const angle = tennisCourtAngle(field)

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

  changeoverArea(group, field, angle, elevation)

  return group
}
