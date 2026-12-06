import type { LightBoundary } from '../campus-lighting'
import type { CampusField, Elevation } from '../../kernel/model-types'
import type { CampusPose } from '../../sim/traffic/actor-types'
import { Group, Mesh } from 'three'
import { litLens, unlitLens } from '../interiors/fixture-materials'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { courtAxes } from './court'
import { contains } from '../../kernel/model'
import { outdoorSportsOpen } from '../../sim/activities/sport-session'
import { lightPools } from '../campus-lighting'

export function courtFloodlights(
  field: CampusField,
  elevation: Elevation,
  boundary?: LightBoundary | null,
) {
  const { point } = courtAxes(field.frame)

  const mast = new Part(),
    face = new Part()

  mast.box(-0.12, -0.12, 0, 0.24, 0.24, 11.8)
  mast.box(-0.09, -1.3, 11.55, 0.18, 2.6, 0.18)
  for (const lateral of [-0.85, 0.85]) {
    mast.box(-0.25, lateral - 0.37, 11.35, 0.38, 0.74, 0.5)
    face.poly('lamp', [
      W(0.1, lateral - 0.34, 11.33),
      W(0.1, lateral + 0.34, 11.33),
      W(0.38, lateral + 0.34, 11.78),
      W(0.38, lateral - 0.34, 11.78),
    ])
  }

  const poles = new Part(),
    lenses = new Part(),
    posts = []

  for (const along of [0.17, 0.5, 0.83]) {
    const target = point(along, 0.5)

    for (const side of [0.025, 0.975]) {
      const [x, y] = point(along, side)
      const angle = Math.atan2(target[1] - y, target[0] - x)
      const base = elevation(x, y)

      poles.put(mast, x, y, angle, base)
      lenses.put(face, x, y, angle, base)
      posts.push([x, y, Math.cos(angle), Math.sin(angle)])
    }
  }

  const group = new Group()
  const heads = lenses.build('floodlight-lenses')

  const lens = heads.children[0]

  if (!(lens instanceof Mesh)) throw new TypeError('Missing floodlight lens')

  const glow = lightPools(posts, elevation, boundary, {
    offset: 18,
    across: 24,
    along: 25,
  })

  group.add(poles.build('floodlight-masts'), heads, glow)

  return {
    group,
    update(
      hour: number,
      dusk: number,
      players: { pose?: Pick<CampusPose, 'x' | 'y' | 'hidden'> | null }[],
    ) {
      const on =
        dusk > 0.08 &&
        (outdoorSportsOpen(hour) ||
          players.some(
            ({ pose }) =>
              pose &&
              !pose.hidden &&
              contains([pose.x, pose.y], field.rings[0]),
          ))

      glow.userData.setDusk(on ? dusk : 0)
      lens.material = on ? litLens : unlitLens
    },
  }
}
