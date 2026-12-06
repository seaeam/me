import type { LightBoundary } from '../campus-lighting'
import type { Coordinate } from '../../kernel/geo-types'
import type { CampusPlaza, Elevation } from '../../kernel/model-types'
import { Group, Mesh, SphereGeometry } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { CampusPath as Path } from '../../sim/traffic/campus-path'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { tree } from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { litLens } from '../interiors/fixture-materials'
import { beam } from '@/pages/post/components/factory-yard/vendor/yard/models/works'
import { lightPools } from '../campus-lighting'
import { contains } from '../../kernel/footprint'
import { flatFace } from '../buildings/foundation'

function gardenLamp() {
  const lamp = new Group(),
    pole = new Part()

  const sphere = new SphereGeometry(1, 12, 8)

  pole.cylZ(0, 0, 0, 0.16, 0.32)
  pole.cylZ(0, 0, 0.32, 0.075, 2.98)
  for (const side of [-1, 0, 1]) {
    const x = side * 0.48,
      z = side ? 2.85 : 3.3

    const radius = side ? 0.15 : 0.22

    if (side) beam(pole, [0, 0, 2.45], [x, 0, z], 0.07, 'n')

    const globe = new Mesh(sphere, litLens)

    globe.position.copy(W(x, 0, z + radius))
    globe.scale.setScalar(radius)
    lamp.add(globe)
  }

  lamp.add(pole.build('garden-lamp-post'))

  return lamp
}

export function libraryGarden(
  courtyard: CampusPlaza,
  elevation: Elevation,
  boundary?: LightBoundary | null,
) {
  const [a, b] = courtyard.rings[0]
  const span = Math.hypot(b[0] - a[0], b[1] - a[1])

  const ux = (b[0] - a[0]) / span,
    uy = (b[1] - a[1]) / span

  const at = (u: number, v: number): Coordinate => [
    a[0] + u * ux - v * uy,
    a[1] + u * uy + v * ux,
  ]

  // Estimated from the planted strip on the street side of the forecourt.
  // Keep the paved walk between the sign wall and the inner kerb.
  const outline = [
    [18, 6.4],
    [25.5, 6.5],
    [29.2, 8.8],
    [25.7, 13],
    [29.7, 21.8],
    [28.6, 25.2],
    [26.3, 24.3],
    [13, 11],
    [11, 6.2],
    [18, 6.4],
  ]

  const edge = new Path(
    outline.map(([u, v]) => at(u, v)),
    2,
    true,
  )

  const ring: Coordinate[] = []

  for (let d = 0; d < edge.length; d += 0.55) {
    const p = edge.at(d)

    ring.push([p.x, p.y])
  }

  ring.push(ring[0])

  const bed = new Part(),
    trees = new Part()

  const level = elevation(...at(21, 11)) + 0.2

  flatFace(bed, [ring], level, 'grass')
  for (let i = 1; i < ring.length; i++) {
    const start = ring[i - 1],
      end = ring[i]

    const top = W(...start, level),
      next = W(...end, level)

    bed.poly('body', [
      W(...start, elevation(...start)),
      W(...end, elevation(...end)),
      next,
      top,
    ])
    bed.seg('line', top, next)
  }

  for (const [u, v, scale] of [
    [15.6, 8.6, 0.94],
    [21, 10, 1.13],
    [25, 9, 0.86],
    [23.5, 15.1, 1.02],
    [27.4, 19.8, 1.08],
  ])
    tree(trees, ...at(u, v), scale, level)

  const group = new Group(),
    lamps = new Group()

  const lamp = gardenLamp()

  const posts = [
    [17.8, 7.4],
    [28, 23.2],
  ].map(([u, v]) => {
    const [x, y] = at(u, v)
    const copy = lamp.clone()

    copy.position.copy(W(x, y, level))
    copy.rotation.y = -Math.atan2(uy, ux)
    lamps.add(copy)

    return [x, y, 1, 0]
  })

  const light = lightPools(
    posts,
    (x: number, y: number) =>
      contains([x, y], ring) ? level : elevation(x, y),
    boundary,
    {
      offset: 0,
      across: 4.8,
      along: 4.8,
    },
  )

  group.name = 'library-garden'
  lamps.name = 'garden-lamps'
  group.add(
    bed.build('planting-bed'),
    trees.build('courtyard-trees'),
    lamps,
    light,
  )

  return { group, light }
}
