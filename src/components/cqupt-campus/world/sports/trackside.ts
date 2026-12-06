import type { CampusField, Elevation } from '../../kernel/model-types'
import type { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { bench } from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { stadiumLayout } from './athletics'
import { tracksidePlacements } from './trackside-layout'

function footballDugout() {
  const p = new Part()

  for (const x of [-2.1, 0, 2.1]) bench(p, x, 0, 'n', 0)

  // Open to the pitch, with clear end panels under a shallow curved canopy.
  const ribs = [
    [0.64, 0],
    [0.64, 1.44],
    [0.56, 1.83],
    [0.3, 2.05],
    [-0.23, 2.16],
    [-0.64, 2.16],
  ]

  for (let i = 1; i < ribs.length; i++) {
    const [a, b] = ribs[i - 1],
      [c, d] = ribs[i]

    p.poly(i === 1 ? 'glass' : 'body', [
      W(-3.45, a, b),
      W(3.45, a, b),
      W(3.45, c, d),
      W(-3.45, c, d),
    ])
    for (const x of [-3.45, 0, 3.45]) p.seg('line', W(x, a, b), W(x, c, d))

    p.seg('detail', W(-3.45, c, d), W(3.45, c, d))
  }

  for (const x of [-3.45, 3.45]) {
    p.poly('glass', [
      W(x, -0.64, 0.1),
      W(x, 0.64, 0.1),
      W(x, 0.64, 1.45),
      W(x, 0.2, 1.86),
      W(x, -0.64, 1.86),
    ])
    p.box(x - 0.035, -0.64, 0, 0.07, 0.07, 2.16)
  }

  return p
}

export function tracksideFacilities(
  group: Group,
  field: CampusField,
  elevation: Elevation,
) {
  const layout = stadiumLayout(field)
  const { point, radius, straight, outer } = layout
  const sites = tracksidePlacements(field, layout)

  if (field.name === '太极运动场') {
    const shelters = new Part(),
      dugout = footballDugout()

    for (const { center, angle } of sites)
      shelters.put(dugout, ...center, angle, elevation(...center))

    group.add(shelters.build('team-dugouts'))

    return
  }
  if (field.name !== '风华运动场') return

  const finish = new Part()

  const at = (x: number, y: number) => {
    const pos = point(x, y)

    return W(...pos, elevation(...pos) + 0.035)
  }

  const gate = straight / 2 - 3.5

  finish.seg('line', at(gate, radius), at(gate, outer))
  for (let lane = 0; lane < 8; lane++) {
    const y = radius + ((lane + 0.5) * (outer - radius)) / 8

    finish.seg('detail', at(gate - 1.05, y - 0.19), at(gate - 0.62, y))
    finish.seg('detail', at(gate - 0.62, y), at(gate - 1.05, y + 0.19))
  }

  group.add(finish.build('track-finish'))

  const [station] = sites

  if (!station) return

  const kit = new Part()

  kit.box(-0.09, -2.25, 0.17, 0.18, 4.5, 0.14)
  for (let i = 0; i <= 18; i++) {
    const a = -2.25 + i * 0.25

    kit.seg('line', W(-0.085, a, 0.312), W(i % 4 === 0 ? 0.09 : 0, a, 0.312))
  }

  for (const dy of [-1.95, 1.95]) kit.box(-0.1, dy - 0.08, 0, 0.2, 0.16, 0.17)

  kit.box(-0.92, -0.62, 0.65, 0.25, 1.25, 0.07)
  for (const dy of [-0.47, 0.47]) kit.box(-0.89, dy - 0.07, 0, 0.19, 0.14, 0.65)

  for (const dy of [-0.28, 0.29]) {
    kit.cylZ(-0.8, dy, 0.1, 0.023, 1.47, 8)
    kit.box(-1.07, dy - 0.04, 1.55, 0.54, 0.08, 0.06)
    for (let j = 0; j < 6; j++)
      kit.seg(
        'detail',
        W(-1.03 + j * 0.09, dy, 1.6),
        W(-1.03 + j * 0.09, dy, 1.69),
      )
  }

  const tools = new Part()

  tools.put(kit, ...station.center, station.angle, elevation(...station.center))
  group.add(tools.build('long-jump-equipment'))
}
