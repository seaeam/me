import { Group } from 'three'
import {
  FRONT,
  W,
} from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { gateLandmark } from './gate-landmark'

// The street-facing side is opposite the photographer's east-southeast bearing.
// Local x runs left to right in the photo and local z points towards the street.
const bearing = (-114.66 * Math.PI) / 180

export function chongwenGate(place, ground, project) {
  const [cx, cy] = place.center
  const base = ground(cx, cy)
  const group = new Group()

  group.position.set(cx, base, cy)
  group.rotation.y = bearing

  const c = Math.cos(bearing),
    s = Math.sin(bearing)

  const foot = (x, z) =>
    ground(cx + x * c + z * s, cy - x * s + z * c) - base - 0.16

  const canopy = new Part()

  // A shallow canopy over the passage extends back over the right-hand bay.
  canopy.box(-12, -1.4, 4.05, 24, 3.6, 1.4)
  canopy.box(4.8, -5.8, 4.05, 7.2, 4.4, 1.4)
  for (const [x, z] of [
    [10.95, 1.3],
    [10.95, -5.15],
    [4.95, -5.15],
    [3.2, -1.25],
  ]) {
    const bottom = foot(x, z)

    canopy.box(x - 0.32, z - 0.32, bottom, 0.64, 0.64, 4.05 - bottom)
  }

  const face = FRONT(-12, 2.2, 5.45)

  canopy.text(face, '重庆邮电大学', 5.7, 0.96, 0.79, 'ink', 'middle')
  group.add(canopy.build('street-canopy'))

  const piers = new Group()

  piers.name = 'tiled-piers'
  for (const x of [-8.8, -4.5]) {
    const pier = new Part(),
      bottom = foot(x, 0)

    pier.box(x - 0.64, -1.65, bottom, 1.28, 3.3, 8.65 - bottom, 'k')
    // The tile joints on the two upper blades remain visible above the lintel.
    for (let z = -1.4; z < 1.65; z += 0.32)
      pier.seg('detail', W(x + 0.645, z, 5.45), W(x + 0.645, z, 8.65))

    for (let h = 5.75; h < 8.65; h += 0.32)
      pier.seg('detail', W(x + 0.645, -1.65, h), W(x + 0.645, 1.65, h))

    piers.add(pier.build())
  }

  group.add(piers)

  const wings = new Part()

  // Glazing is recessed between a solid sill and a tiled head on both sides
  // of the passage. The right pavilion sits farther back under the return.
  for (const [left, right, front, depth] of [
    [-8.2, -5.1, 1.4, 3.1],
    [4.25, 10.45, -0.45, 4.5],
  ]) {
    const width = right - left

    const bottom = Math.min(
      ...[left, right].flatMap((x) =>
        [front, front - depth].map((z) => foot(x, z)),
      ),
    )

    wings.box(left, front - depth, bottom, width, depth, 0.95 - bottom)
    wings.box(
      left + 0.08,
      front - depth + 0.08,
      0.95,
      width - 0.16,
      depth - 0.16,
      1.65,
      'g',
    )
    wings.box(left, front - depth, 2.6, width, depth, 0.68)
    for (const x of [left, right - 0.3]) {
      wings.box(x, front - depth, 0.95, 0.3, depth, 1.65)
    }

    for (let x = left + 0.9; x < right - 0.35; x += 0.95) {
      for (const z of [front - 0.07, front - depth + 0.07]) {
        wings.seg('line', W(x, z, 0.95), W(x, z, 2.6))
      }
    }
  }

  group.add(wings.build('glazed-wings'))

  const flags = new Part()

  for (const [x, height] of [
    [-1.45, 8.5],
    [0, 9.3],
    [1.45, 8.5],
  ]) {
    flags.box(x - 0.045, -0.04, 5.45, 0.09, 0.08, height - 5.45, 'k')

    const cloth = [
      W(x + 0.05, 0, height - 0.12),
      W(x + 0.42, 0.13, height - 0.91),
      W(x + 0.24, 0.18, height - 1.68),
      W(x + 0.05, 0, height - 1.24),
    ]

    flags.poly('body', cloth)
    flags.poly('body', [...cloth].reverse())
    cloth.forEach((p, i) =>
      flags.seg('detail', p, cloth[(i + 1) % cloth.length]),
    )
  }

  group.add(flags.build('roof-flags'))

  return gateLandmark(place, group, base, project)
}
