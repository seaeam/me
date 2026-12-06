import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField } from '../../kernel/model-types'
import type { Basin } from './field-types'
import type { Group } from 'three'
import { Matrix4, TorusGeometry } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'
import { contains } from '../../kernel/footprint'
import { divingTower } from './diving-tower'
import { poolLanes } from '../../sim/activities/swimming'

function exitLadder() {
  const p = new Part()

  const rail = [
    [0.56, 0],
    [0.56, 0.48],
    [0.5, 0.65],
    [0.36, 0.74],
    [0.14, 0.74],
    [-0.02, 0.65],
    [-0.12, 0.47],
    [-0.12, -0.53],
  ]

  for (const x of [-0.32, 0.32]) {
    for (let i = 1; i < rail.length; i++)
      beam(p, [x, ...rail[i - 1]], [x, ...rail[i]], 0.054, 'n')

    p.cylZ(x, 0.56, 0.005, 0.072, 0.03, 10)
  }

  for (const z of [0.04, -0.18, -0.4]) p.box(-0.32, -0.16, z, 0.64, 0.14, 0.035)

  return p
}

function rescueStation() {
  const p = new Part()

  for (const x of [-0.34, 0.34]) {
    p.box(x - 0.05, -0.16, 0, 0.1, 0.32, 0.08)
    p.box(x - 0.035, -0.035, 0.06, 0.07, 0.07, 1.62)
  }

  p.box(-0.38, -0.045, 1.56, 0.76, 0.09, 0.09)

  const ring = new TorusGeometry(0.28, 0.065, 8, 24)

  p.geo(ring, new Matrix4().makeTranslation(0, 1.15, -0.07), 'n')
  ring.dispose()
  p.seg('line', W(-0.18, -0.1, 0.91), W(-0.13, -0.1, 0.51))
  p.seg('line', W(-0.13, -0.1, 0.51), W(0.04, -0.1, 0.54))

  return p
}

const mix = (p: Coordinate, q: Coordinate, f: number): Coordinate => [
  p[0] + (q[0] - p[0]) * f,
  p[1] + (q[1] - p[1]) * f,
]

function rope(ropes: Part, start: Coordinate, end: Coordinate) {
  ropes.seg('line', W(...start, 0.035), W(...end, 0.035))

  const floats = Math.max(
    2,
    Math.round(Math.hypot(end[0] - start[0], end[1] - start[1]) / 2.5),
  )

  for (let i = 0; i < floats; i++) {
    const p = mix(start, end, (i + 0.24) / floats),
      q = mix(start, end, (i + 0.76) / floats)

    ropes.seg('detail', W(...p, 0.075), W(...q, 0.075))
    if (i % 2 === 0) ropes.cylZ(...mix(p, q, 0.5), 0.006, 0.075, 0.083, 8, 'g')
  }
}

function startingBlock() {
  const p = new Part()

  p.box(-0.31, -0.68, 0, 0.62, 0.59, 0.08)
  p.box(-0.2, -0.58, 0.08, 0.4, 0.4, 0.45)
  p.box(-0.39, -0.79, 0.53, 0.78, 0.78, 0.12)
  p.box(-0.39, -0.135, 0.652, 0.78, 0.12, 0.015, 'k')
  p.extrude(
    [
      [-0.31, -0.75, 0.65],
      [-0.31, -0.75, 0.81],
      [-0.31, -0.53, 0.65],
    ],
    [0.62, 0, 0],
    'g',
  )

  return p
}

export function poolEquipment(
  group: Group,
  field: CampusField,
  basins: Basin[],
  base: number,
  water: number,
) {
  const ropes = new Part(),
    ladders = new Part(),
    rescue = new Part(),
    starts = new Part(),
    divider = new Part()

  const ladder = exitLadder(),
    station = rescueStation(),
    block = startingBlock()

  const west = field.poolOutlines
    ?.filter((p) => p.lanes === 10)
    .sort((a, b) => a.ring[0][0] - b.ring[0][0])[0]

  for (const basin of basins) {
    const { ring, lanes } = basin

    if (!lanes) continue

    const [a, b, c, d] = ring

    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])

    for (const [start] of poolLanes(basin))
      starts.put(block, ...start, angle, base)

    // Reserve only the southern eight metres of the unused outside pair.
    // A transverse float line closes the training corner from the lap end.
    const cutoff = 8.5 / Math.hypot(c[0] - b[0], c[1] - b[1])

    for (let i = 1; i < lanes; i++) {
      const start = mix(a, b, i / lanes),
        end = mix(d, c, i / lanes)

      rope(
        ropes,
        start,
        basin === west && i === lanes - 1 ? mix(end, start, cutoff) : end,
      )
    }

    if (basin === west) {
      const corner = mix(d, c, (lanes - 2) / lanes),
        far = mix(a, b, (lanes - 2) / lanes)

      const left = mix(corner, far, cutoff),
        right = mix(c, b, cutoff)

      divider.seg('line', W(...left, 0.06), W(...right, 0.06))
      for (let i = 0; i < 8; i++)
        divider.cylZ(
          ...mix(left, right, (i + 0.5) / 8),
          0.008,
          0.135,
          0.15,
          10,
          i % 2 ? 'n' : 'k',
        )

      const mount = mix(d, c, (lanes - 1) / lanes)
      const tower = divingTower(base - water)

      tower.position.set(mount[0], base, mount[1])
      tower.rotation.y = -Math.atan2(c[1] - d[1], c[0] - d[0])
      group.add(tower)
    }

    for (const [near, far, other] of [
      [a, d, b],
      [c, b, d],
    ]) {
      const side = mix(near, far, 0.29)

      const dx = far[0] - near[0],
        dy = far[1] - near[1]

      const length = Math.hypot(dx, dy)

      // Local positive y points onto the deck on either bank.
      const turn =
        -dy * (near[0] - other[0]) + dx * (near[1] - other[1]) >= 0 ? 1 : -1

      const angle = Math.atan2(dy, dx) + (turn < 0 ? Math.PI : 0)

      ladders.put(ladder, ...side, angle, base)

      const along = mix(near, far, 0.38)

      const board: Coordinate = [
        along[0] - ((turn * dy) / length) * 1.22,
        along[1] + ((turn * dx) / length) * 1.22,
      ]

      if (
        contains(board, field.rings[0]) &&
        !basins.some((p) => contains(board, p.ring))
      )
        rescue.put(station, ...board, angle, base)
    }
  }

  const lanesGroup = ropes.build('pool-lane-ropes'),
    cutoffGroup = divider.build('pool-diving-divider')

  lanesGroup.position.y = water
  cutoffGroup.position.y = water
  group.add(
    lanesGroup,
    cutoffGroup,
    starts.build('pool-starting-blocks'),
    ladders.build('pool-exit-ladders'),
    rescue.build('pool-rescue-stations'),
  )
}
