import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import { randomSource } from '@/components/terrain-landscape/scene'
import { meadowFox } from './meadow-fox'

export { seatedFox } from './seated-fox'

// Irregular banks of roses frame an opening in the chapter XX watercolor.
// https://madparis.fr/IMG/pdf/cp-petit-prince-en.pdf#page=1
export function roseSprig(
  ctx: InkContext,
  bloomScale: number,
  tilt: number,
  dark: boolean,
  open: boolean,
) {
  ctx.save()
  ctx.rotate(tilt)

  const leaf = dark ? '#8eae95' : '#869d78'

  ctx.strokeStyle = dark ? '#abaf88' : '#8c906b'
  ctx.lineWidth = 0.86
  ctx.stroke(
    new Path2D(
      'M0 0 Q4 -12 -1 -23 Q-4 -30 0 -38 M0 -20 Q-4 -25 -9 -25 M2 -12 Q7 -17 11 -17',
    ),
  )
  ctx.fillStyle = leaf
  ctx.fill(
    new Path2D(
      'M-1 -21 Q-7 -20 -11 -27 Q-4 -28 -1 -21Z M3 -13 Q5 -20 13 -19 Q10 -13 3 -13Z M-2 -29 Q1 -35 6 -33 Q4 -29 -2 -29Z',
    ),
  )
  ctx.translate(0, -38)
  ctx.scale(bloomScale, bloomScale)

  const bloom = new Path2D(
    open
      ? 'M-5 -1 Q-6 -3 -3 -4 Q-3 -6 0 -5 Q3 -6 4 -3 Q7 -2 4 1 Q3 4 0 4 Q-3 4 -4 2Z'
      : 'M-2 1 Q-4 -2 -2 -5 Q0 -8 2 -5 Q4 -3 2 0 L0 3Z',
  )

  ctx.fillStyle = dark ? '#d69991' : '#ce8c87'
  ctx.fill(bloom)
  ctx.strokeStyle = dark ? '#c8827e' : '#a16c6c'
  ctx.lineWidth = 0.67
  ctx.stroke(bloom)
  ctx.stroke(
    new Path2D(
      open
        ? 'M-4 -1 Q-3 2 0 2 Q4 1 3 -2 Q1 -4 -2 -2 Q-3 0 0 1 L1 -1'
        : 'M-1 -5 Q2 -3 0 1',
    ),
  )
  ctx.fillStyle = leaf
  ctx.fill(new Path2D('M-3 2 L0 4 L4 1 L2 5 L0 6Z'))
  ctx.restore()
}

export function foxGarden(
  plants: InkContext,
  body: InkContext,
  ears: InkContext,
  span: number,
  lip: (u: number) => number,
  dark: boolean,
) {
  const random = randomSource(1921)
  const scale = Math.min(1.04, Math.max(0.54, span / 460))
  const foxU = 0.56
  const foxX = span * foxU

  plants.save()
  plants.lineCap = plants.lineJoin = 'round'
  for (const [u, n, wide] of [
    [0.25, 7, 0.12],
    [0.81, 10, 0.16],
    [0.97, 4, 0.1],
  ]) {
    for (let i = 0; i < n; i++) {
      const root = Math.min(1, u + (random() - 0.5) * wide)
      const x = span * root
      const y = lip(root) + 4 * scale
      const size = scale * (0.4 + 0.62 * random())

      plants.save()
      plants.translate(x, y)
      plants.scale(size, size)
      roseSprig(
        plants,
        0.66 + random() * 0.43,
        (random() - 0.57) * 1.26,
        dark,
        i % 3 !== 0,
      )
      plants.restore()
    }
  }

  // The top edges catch the same light as the rose under glass. Each petal
  // turns to a different angle between the rose bank and the open sky.
  const petal = new Path2D(
    'M-5 1 Q-6 -3 -3 -4 Q-1 -5 0 -3 Q4 -6 6 -2 Q6 1 2 3 Q-1 4 -5 1Z',
  )

  const fold = new Path2D('M-4 1 Q-1 2 3 -2 M-3 -3 Q-1 -4 0 -2')

  for (const [u, lift, tilt, size] of [
    [0.78, 44, -0.32, 0.8],
    [0.65, 78, 0.72, 0.6],
    [0.46, 97, -0.54, 0.43],
  ]) {
    plants.save()
    plants.translate(span * u, lip(u) - lift * scale)
    plants.rotate(tilt)
    plants.scale(size * scale, size * scale)
    plants.fillStyle = dark ? '#ce9790' : '#cf9391'
    plants.fill(petal)
    plants.strokeStyle = dark ? '#f5ccab' : '#fce1c1'
    plants.lineWidth = 0.9
    plants.stroke(fold)
    plants.restore()
  }

  plants.restore()
  body.save()
  body.lineCap = body.lineJoin = 'round'

  // A short trail turns uphill and ends just behind the seated fox.
  const paw = new Path2D(
    'M-1.6 0 Q-2 2 0 2 Q2 2 1.6 0 L0 -1Z M-2.5 -1.9q-1 -2 0 -2t1 2Z M-0.9 -3q-0.6 -2.3 0.4 -2.2t0.6 2Z M1 -2.8q0 -2.2 1 -1.9t0 2Z M2.6 -1.4q0.5 -1.9 1.3 -1.4t-0.4 1.6Z',
  )

  for (let step = 0; step < 8; step++) {
    const u = foxU + 0.04 + step * 0.036
    const size = scale * (0.8 + step * 0.048)

    body.save()
    body.translate(u * span, lip(u) + scale * (7 + step * 3 + (step % 2) * 3))
    body.rotate(-1.12 + 0.15 * Math.sin(step))
    body.scale(size, size * 0.78)
    body.fillStyle = dark ? '#cead85' : '#937556'
    body.globalAlpha = 0.6 - step * 0.034
    body.fill(paw)
    body.restore()
  }

  body.restore()

  for (const ctx of [body, ears]) {
    ctx.save()
    ctx.translate(foxX, lip(foxU) + scale * 1.8)
    ctx.scale(scale, scale)
  }

  meadowFox(body, ears, dark)
  ears.restore()
  body.restore()
}
