import type { Coordinate } from '../../kernel/geo-types'
import type { CampusMonument, Elevation } from '../../kernel/model-types'
import type { Project } from './gate-landmark'
import { Group } from 'three'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { arrivalMap, slattedBench } from '../interiors/arrival-furniture'
import { gateLandmark } from './gate-landmark'

// Cross sections follow the photographed cantilever, from the raised tips
// down to the plinth. All dimensions are illustrative metres.
function beamTop(y: number) {
  return (
    8.1 -
    0.11 * y -
    0.024 * Math.max(0, y - 2) ** 2 +
    0.008 * Math.max(0, -y - 6) ** 2
  )
}

function curvedBeam(x: number) {
  const part = new Part()
  let previous

  for (let y = -16; y <= 12; y++) {
    const top = beamTop(y)
    const half = 0.65 + 0.008 * (y + 16)
    const bottom = top - 0.55 - 0.016 * (y + 16)

    const rim = [
      W(x - half, y, top),
      W(x + half, y, top),
      W(x + half, y, bottom),
      W(x - half, y, bottom),
    ]

    if (previous) {
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4

        part.poly(i === 0 ? 'deck' : 'body', [
          previous[i],
          previous[j],
          rim[j],
          rim[i],
        ])
        part.seg('line', previous[i], rim[i])
      }
    }
    if (!previous || y === 12) {
      part.poly('body', rim)
      rim.forEach((p, i) => part.seg('line', p, rim[(i + 1) % 4]))
    }

    previous = rim
  }

  return part.build('cantilever')
}

export function tengfeiGate(
  place: CampusMonument,
  ground: Elevation,
  project: Project,
) {
  const [cx, cy] = place.center
  const base = ground(cx, cy)

  const footing = (y: number) =>
    Math.min(ground(cx - 2, cy + y), ground(cx + 2, cy + y)) - base - 0.2

  const group = new Group(),
    beams = new Group()

  beams.name = 'curved-beams'
  beams.add(curvedBeam(-1.3), curvedBeam(1.3))

  const pier = new Part(),
    heel = footing(-11.5)

  pier.extrude(
    [
      [-1.9, -12.5, heel],
      [-1.9, -10.7, heel],
      [-1.9, -6.7, beamTop(-6.7) - 0.65],
      [-1.9, -8.15, beamTop(-8.15) - 0.65],
    ],
    [3.8, 0, 0],
  )

  const ties = new Part()

  for (let y = -11; y <= 10; y += 3) {
    ties.box(-0.85, y, beamTop(y) - 0.52, 1.7, 0.15, 0.18)
    ties.seg(
      'detail',
      W(-0.78, y, beamTop(y) - 0.44),
      W(0.78, Math.min(12, y + 2.6), beamTop(Math.min(12, y + 2.6)) - 0.44),
    )
  }

  const crest = new Part(),
    foot = footing(14)

  crest.extrude(
    [
      [-2.1, 10.2, foot],
      [-2.1, 16.6, foot],
      [-2.1, 16.4, 4.85],
      [-2.1, 13.5, 6.5],
      [-2.1, 10.6, 4.9],
    ],
    [4.2, 0, 0],
    'k',
  )

  const badge = [
    [12.7, 0.8],
    [15, 0.52],
    [17.3, 0.8],
    [17.55, 1.2],
    [17.3, 2.6],
    [16.6, 4.5],
    [15.3, 6.55],
    [15, 6.8],
    [14.7, 6.55],
    [13.4, 4.5],
    [12.7, 2.6],
    [12.45, 1.2],
  ]

  for (const face of [-1, 1]) {
    const x = face * 2.13

    crest.extrude(
      badge.map(([y, h]) => [x, y, h]),
      [face * 0.15, 0, 0],
      'n',
      { seams: false },
    )

    // The seal has a light triangular glyph on a dark inset. Draw the cutouts
    // on the same face so the emblem remains legible in both Yard themes.
    const relief = (points: Coordinate[], depth: number, tone: string) =>
      crest.poly(
        tone,
        points.map(([y, h]) => W(x + face * depth, y, h)),
      )

    relief(
      badge.map(([y, h]) => [15 + (y - 15) * 0.76, 3.6 + (h - 3.6) * 0.7]),
      0.17,
      'kob',
    )
    relief(
      [
        [13.45, 1.94],
        [16.55, 1.94],
        [15, 5.65],
      ],
      0.18,
      'deck',
    )

    const slots: Coordinate[][] = [
      [
        [14.53, 3.56],
        [14.75, 3.56],
        [15.08, 4.5],
        [14.99, 4.92],
      ],
      [
        [14.88, 3.56],
        [15.08, 3.56],
        [15.29, 4.05],
        [15.18, 4.38],
      ],
      [
        [15.21, 3.56],
        [15.42, 3.56],
        [15.34, 3.83],
      ],
      [
        [13.88, 2.17],
        [14.07, 2.17],
        [14.48, 3.04],
        [15.22, 3.04],
        [15.34, 3.31],
        [14.39, 3.31],
      ],
      [
        [14.22, 2.17],
        [14.41, 2.17],
        [14.62, 2.64],
        [15.05, 2.64],
        [15.15, 2.87],
        [14.55, 2.87],
      ],
      [
        [14.56, 2.17],
        [14.83, 2.17],
        [14.93, 2.41],
        [14.67, 2.41],
      ],
      [
        [15.03, 2.17],
        [15.25, 2.17],
        [15.6, 2.94],
        [15.5, 3.2],
      ],
      [
        [15.46, 2.17],
        [15.67, 2.17],
        [15.81, 2.48],
        [15.71, 2.73],
      ],
    ]

    for (const slot of slots) {
      // Each L-shaped slot separates at its inside corner into two quads.
      if (slot.length === 6) {
        relief([slot[0], slot[1], slot[2], slot[5]], 0.19, 'kob')
        relief(slot.slice(2), 0.19, 'kob')
      } else relief(slot, 0.19, 'kob')
    }
  }

  group.add(
    beams,
    pier.build('inclined-pier'),
    ties.build('cross-ties'),
    crest.build('crest-plinth'),
  )

  const map = arrivalMap()
  const seat = slattedBench('meeting-bench')

  // Keep the meeting point by the outer end of the crest, off the carriageway.
  map.position.set(-1.68, ground(cx - 1.68, cy + 18.6) - base, 18.6)
  seat.position.set(1.56, ground(cx + 1.56, cy + 18.6) - base, 18.6)
  group.add(map, seat)
  group.position.set(cx, base, cy)

  return gateLandmark(place, group, base, project)
}
