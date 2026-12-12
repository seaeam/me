import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import { randomSource } from '@/components/terrain-landscape/scene'

// The large ears and sweeping brush are from the fox studies in chapter XXI.
// https://www.themorgan.org/literary-historical/451206
export function seatedFox(ctx: InkContext, dark: boolean) {
  const ink = dark ? '#d1a578' : '#937145'
  const coat = ctx.createLinearGradient(-10, -31, 10, 0)

  coat.addColorStop(0, dark ? '#dfa972' : '#dcab70')
  coat.addColorStop(0.55, dark ? '#bc7d50' : '#c97c48')
  coat.addColorStop(1, dark ? '#845e50' : '#a66749')

  const fur = (d: string, wash: string | CanvasGradient) => {
    const stroke = new Path2D(d)

    ctx.fillStyle = wash
    ctx.fill(stroke)
    ctx.strokeStyle = ink
    ctx.lineWidth = 0.92
    ctx.stroke(stroke)
  }

  const cream = dark ? '#e4cba2' : '#f5e7c5'

  // Both ears, the near foreleg and the pale tail tip are readable in profile.
  fur('M-8 -27 Q-13 -31 -14 -43 Q-9 -41 -5 -32 L-4 -26Z', coat)
  fur(
    'M-8 -25 Q-4 -30 -4 -32 Q-4 -38 1 -46 Q4 -38 1 -28 Q2 -23 0 -20 Q1 -16 9 -12 Q15 -7 12 0 Q6 5 -5 2 L-10 2 L-9 0 L-7 -1 L-8 -13 Q-13 -16 -14 -20 L-24 -23 Q-25 -25 -22 -25 L-16 -25 Q-14 -28 -8 -25Z',
    coat,
  )
  fur(
    'M6 0 Q12 -3 16 -8 Q22 -14 30 -12 Q35 -12 41 -17 Q39 -5 27 -1 Q17 4 7 3Z',
    coat,
  )
  fur(
    'M28 -12 Q35 -12 41 -17 Q40 -9 34 -5 L34 -8 L29 -6 L31 -10 L27 -8Z',
    cream,
  )
  fur(
    'M-21 -24 Q-15 -22 -12 -24 L-8 -22 L-9 -20 L-5 -19 L-8 -17 L-6 -13 Q-12 -15 -15 -20Z',
    cream,
  )
  ctx.strokeStyle = ink
  ctx.lineWidth = 0.78
  ctx.stroke(
    new Path2D(
      'M-12 -40 L-8 -32 M0 -42 Q1 -36 -2 -31 M-6 -13 L-4 -2 L-7 1 M4 -8 Q-1 -7 0 -1 M12 1 Q19 1 24 -4 M16 -4 L23 -9 M-12 -26 L-10 -26',
    ),
  )
  ctx.fillStyle = dark ? '#795843' : '#886249'
  ctx.fill(
    new Path2D(
      'M-8 -8 L-5 -4 L-5 0 L-10 2 L-10 0 L-8 -2Z M-1 -41 Q1 -38 -2 -33 L-3 -33Z',
    ),
  )
  ctx.strokeStyle = dark ? '#eac99a' : '#efd3a4'
  ctx.lineWidth = 0.68
  ctx.stroke(
    new Path2D(
      'M0 -27 Q-1 -22 0 -20 M1 -15 Q6 -12 8 -9 M4 -14 L7 -12 M7 -10 L10 -7 M14 -3 Q20 -8 24 -9 M19 -4 L24 -7 M-12 -20 L-9 -19',
    ),
  )
  ctx.fillStyle = dark ? '#59463a' : '#69513b'
  ctx.fill(
    new Path2D(
      'M-24 -25 L-21 -25 L-23 -23Z M-14 -25 Q-12 -27 -10 -25 Q-12 -24 -14 -25Z',
    ),
  )
}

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
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.beginPath()
    // A slight overlap at the roots keeps the fur joined through the flick.
    if (ctx === ears) ctx.rect(-17, -48, 22, 19)
    else ctx.rect(-27, -30, 74, 39)

    ctx.clip()
    seatedFox(ctx, dark)
    ctx.restore()
  }
}
