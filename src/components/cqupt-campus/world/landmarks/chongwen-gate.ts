import type { CampusMonument, Elevation } from '../../kernel/model-types'
import type { Project } from './gate-landmark'
import { Group } from 'three'
import {
  FRONT,
  W,
  plane,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { gateLandmark } from './gate-landmark'

// The street-facing side is opposite the photographer's east-southeast bearing.
// Local x runs left to right in the photo and local z points towards the street.
const bearing = (-114.66 * Math.PI) / 180

export function chongwenGate(
  place: CampusMonument,
  ground: Elevation,
  project: Project,
) {
  const [cx, cy] = place.center
  const base = ground(cx, cy)
  const group = new Group()

  group.position.set(cx, base, cy)
  group.rotation.y = bearing

  const c = Math.cos(bearing),
    s = Math.sin(bearing)

  const pavement = (x: number, z: number) =>
    ground(cx + x * c + z * s, cy - x * s + z * c) - base

  const foot = (x: number, z: number) => pavement(x, z) - 0.16
  const street = pavement(6.83, 0.42)
  const campus = pavement(8.75, -6.37)
  const writing = pavement(6.94, -6.64)
  const streetHead = Math.min(2.6, street + 2.12)
  const campusHead = Math.min(2.6, campus + 2.12)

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
    if (left > 0) {
      // The two hatches are offset so the attendant can work at either side.
      for (const x of [left + 0.08, right - 0.16])
        wings.box(x, front - depth + 0.08, 0.95, 0.08, depth - 0.16, 1.65, 'g')

      for (const [z, opening, end, top, sill] of [
        [front - 0.16, 5.75, 8.1, streetHead, street + 0.95],
        [front - depth + 0.08, 7.87, 9.95, campusHead, campus + 0.98],
      ]) {
        wings.box(left + 0.08, z, 0.95, opening - left - 0.08, 0.08, 1.65, 'g')
        wings.box(end, z, 0.95, right - end - 0.08, 0.08, 1.65, 'g')
        if (top < 2.6)
          wings.box(opening, z, top, end - opening, 0.08, 2.6 - top, 'g')
        if (sill > 0.95)
          wings.box(opening, z, 0.95, end - opening, 0.08, sill - 0.95)
      }
    } else {
      wings.box(
        left + 0.08,
        front - depth + 0.08,
        0.95,
        width - 0.16,
        depth - 0.16,
        1.65,
        'g',
      )
    }

    wings.box(left, front - depth, 2.6, width, depth, 0.68)
    for (const x of [left, right - 0.3]) {
      wings.box(x, front - depth, 0.95, 0.3, depth, 1.65)
    }

    for (let x = left + 0.9; x < right - 0.35; x += 0.95) {
      for (const z of [front - 0.07, front - depth + 0.07]) {
        const open =
          z === front - 0.07 ? x >= 5.75 && x <= 8.1 : x >= 7.87 && x <= 9.95

        const low = open ? (z === front - 0.07 ? streetHead : campusHead) : 0.95

        wings.seg('line', W(x, z, low), W(x, z, 2.6))
      }
    }
  }

  const counter = new Part()

  counter.box(5.62, -0.96, street + 0.95, 2.6, 0.95, 0.085)
  counter.box(7.52, -0.49, street + 1.035, 0.28, 0.16, 0.16, 'k')
  counter.box(7.55, -0.32, street + 1.075, 0.22, 0.015, 0.09, 'g')

  const checkIn = new Part()

  // Campus side: a waist-high hatch beside a lower writing desk. Extend its
  // front past the canopy edge so the visitor can read and sign under cover.
  checkIn.box(7.82, -5.79, campus + 0.98, 2.25, 1.05, 0.09)
  checkIn.box(6.22, -6.1, writing + 0.78, 1.6, 1.26, 0.085)
  for (const [x, z, height] of [
    [6.3, -6.04, writing + 0.78],
    [7.63, -6.04, writing + 0.78],
    [9.81, -5.68, campus + 0.98],
  ]) {
    const bottom = foot(x, z)

    checkIn.box(x, z, bottom, 0.1, 0.28, height - bottom, 'k')
  }

  // A pair of pages lies flat at the signing end; the reader faces the queue.
  for (const dx of [0, 0.225])
    checkIn.box(6.72 + dx, -5.87, writing + 0.865, 0.215, 0.31, 0.018)

  checkIn.box(7.25, -5.83, writing + 0.865, 0.028, 0.21, 0.025, 'k')
  checkIn.box(9.37, -5.5, campus + 1.07, 0.37, 0.25, 0.11, 'k')
  checkIn.box(9.4, -5.485, campus + 1.18, 0.31, 0.18, 0.02, 'g')
  // The registration sign faces the campus approach above the raised sash.
  checkIn.box(7.68, -5.22, campusHead + 0.02, 2.52, 0.29, 0.45)

  const campusFace = plane(
    [10.2, -5.22, campusHead + 0.47],
    [-1, 0, 0],
    [0, 0, -1],
  )

  checkIn.text(campusFace, '返校登记', 1.26, 0.32, 0.28, 'ink', 'middle')

  const ledge = new Part()

  for (const x of [-7.92, -5.63])
    ledge.box(x, 1.43, foot(x, 1.65), 0.15, 0.41, 0.73 - foot(x, 1.65))

  ledge.box(-8.03, 1.41, 0.73, 2.71, 0.48, 0.085)
  group.add(
    wings.build('glazed-wings'),
    counter.build('visitor-window'),
    checkIn.build('campus-check-in'),
    ledge.build('parcel-ledge'),
  )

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
