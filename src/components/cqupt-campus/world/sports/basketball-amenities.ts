import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField, Elevation } from '../../kernel/model-types'
import type { Group } from 'three'
import { Matrix4, SphereGeometry } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { bench } from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { courtAxes } from './court'

export function scorerTable() {
  const p = new Part()

  p.box(-1.25, -0.37, 0.76, 2.5, 0.74, 0.08)
  for (const x of [-1.12, 1.02]) p.box(x, -0.29, 0, 0.1, 0.58, 0.76)

  p.box(-1.16, 0.28, 0.25, 2.32, 0.06, 0.48, 'g')
  p.box(-0.5, 0.13, 0.84, 1, 0.1, 0.35, 'k')
  for (const x of [-0.34, -0.14, 0.09, 0.28]) {
    p.box(x, 0.22, 0.89, 0.14, 0.024, 0.24)
    p.seg('detail', W(x, 0.246, 1.01), W(x + 0.14, 0.246, 1.01))
  }

  bench(p, 0, -0.92, 's', 0)

  return p
}

export function guihuaSupply(
  group: Group,
  center: Coordinate,
  angle: number,
  elevation: Elevation,
) {
  const transform = (part: Part, name: string) => {
    const batch = new Part()

    batch.put(part, ...center, angle, elevation(...center))
    group.add(batch.build(name))
  }

  const roof = new Part()

  // The two ends and the pitch-facing side stay open for people walking in.
  for (const x of [-5.55, -1.8, 1.8, 5.55]) {
    roof.box(x - 0.065, -0.79, 0, 0.13, 0.13, 2.35)
    roof.box(x - 0.06, -0.79, 2.31, 0.12, 1.58, 0.14)
  }

  roof.box(-5.82, -0.93, 2.45, 11.64, 1.96, 0.12)
  for (let x = -5.5; x < 5.65; x += 0.64)
    roof.seg('detail', W(x, -0.91, 2.57), W(x, 1.01, 2.57))

  transform(roof, 'courtside-shelter')

  const water = new Part()

  water.box(-7.45, -0.38, 0, 0.7, 0.62, 1.03)
  water.box(-7.44, -0.38, 1.03, 0.68, 0.15, 0.51, 'g')
  water.box(-7.26, -0.25, 1.31, 0.09, 0.28, 0.08, 'k')
  water.box(-7.39, -0.21, 1.03, 0.59, 0.38, 0.04, 'k')
  transform(water, 'bottle-filler')

  const rack = new Part()

  for (const x of [6.05, 7.79])
    for (const y of [-0.34, 0.24]) {
      rack.cylZ(x, y, 0.1, 0.035, 1.1, 8)
      rack.cylY(x, y - 0.035, 0.095, 0.085, 0.07, 8, 'k')
    }

  for (const z of [0.32, 0.88])
    for (const y of [-0.21, 0.13]) rack.box(6.04, y, z, 1.79, 0.035, 0.035)

  const ball = new SphereGeometry(0.12, 12, 8)

  for (const x of [6.24, 6.55, 6.86, 7.17, 7.48])
    for (const z of [0.43, 1])
      rack.geo(ball, new Matrix4().makeTranslation(x, z, -0.04), 'n')

  ball.dispose()
  transform(rack, 'ball-storage')
}

export function floodlitSidelines(
  group: Group,
  field: CampusField,
  elevation: Elevation,
) {
  const { point, ab, bc } = courtAxes(field.frame)
  const length = Math.max(ab, bc)

  const start = point(0, 0),
    end = point(1, 0)

  const angle = Math.atan2(end[1] - start[1], end[0] - start[0])

  const equipment = new Part(),
    desk = scorerTable()

  for (const u of [0.31, 0.67]) {
    const c = point(u, 0.047)

    equipment.put(desk, ...c, angle, elevation(...c))
  }

  group.add(equipment.build('court-officials'))

  // Nine full-size courts fill almost the entire length. Stop loose balls at
  // the outer sidelines where the players have several metres of run-off.
  const net = new Part()

  for (const [from, to] of [
    [0.07, 0.25],
    [0.73, 0.92],
  ]) {
    const width = (to - from) * length,
      center = point((from + to) / 2, 0.965)

    const panel = new Part()

    for (let i = 0; i <= 4; i++)
      panel.cylZ(width * (i / 4 - 0.5), 0, 0, 0.05, 3.25, 8)

    for (let i = 0; i <= 32; i++) {
      const x = width * (i / 32 - 0.5)

      panel.seg('detail', W(x, 0, 0.16), W(x, 0, 3.15))
    }

    for (let i = 0; i <= 11; i++)
      panel.seg(
        i === 11 ? 'line' : 'detail',
        W(-width / 2, 0, 0.16 + i * 0.27),
        W(width / 2, 0, 0.16 + i * 0.27),
      )

    net.put(panel, ...center, angle, elevation(...center))
  }

  group.add(net.build('perimeter-ball-net'))
}
