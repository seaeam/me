import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { ShapeUtils, Vector2 } from 'three'
import { surveyFoundation } from '../../kernel/foundation-survey'
import type { Elevation } from '../../kernel/model-types'
import type { PlanPoint } from './room-types'

export function flatFace(
  part: Part,
  rings: PlanPoint[][],
  z: number,
  fill: string,
) {
  const paths = rings.map((r) =>
    r.slice(0, -1).map(([x, y]) => new Vector2(x, y)),
  )

  const triangles = ShapeUtils.triangulateShape(paths[0], paths.slice(1))
  const points = paths.flat().map((p) => W(p.x, p.y, z))

  for (const [a, b, c] of triangles)
    part.tri(fill, points[a], points[b], points[c])
}

export function makeFoundation(
  place: Parameters<typeof surveyFoundation>[0],
  elevation: Elevation,
  minimumBase = -Infinity,
) {
  const { base: siteLevel, profiles } = surveyFoundation(place, elevation)
  const base = Math.max(siteLevel, minimumBase)
  const p = new Part()

  for (const points of profiles) {
    for (let i = 1; i < points.length; i++) {
      const [x, y, h] = points[i - 1],
        [bx, by, bh] = points[i]

      p.poly('body', [
        W(x, y, h - 0.25),
        W(bx, by, bh - 0.25),
        W(bx, by, base),
        W(x, y, base),
      ])

      // Draw the visible part of each masonry course above the hillside.
      for (let z = base - 0.22; z > Math.min(h, bh); z -= 1.5) {
        const cross = Math.max(0, Math.min(1, (z - h) / (bh - h || 1)))

        const u = h > z ? cross : 0,
          v = bh > z ? cross : 1

        p.seg(
          'detail',
          W(x + (bx - x) * u, y + (by - y) * u, z),
          W(x + (bx - x) * v, y + (by - y) * v, z),
        )
      }
    }

    const [x, y, h] = points[0]

    p.seg('line', W(x, y, h), W(x, y, base))
  }

  return { base, foundation: p.build('foundation') }
}
