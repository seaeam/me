import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import { createNoise2D } from 'simplex-noise'
import { randomSource } from '@/components/terrain-landscape/scene'

export function starfield(
  ctx: InkContext,
  band: InkContext,
  w: number,
  h: number,
  dark: boolean,
) {
  const random = randomSource(1943)
  const noise = createNoise2D(random)
  const gold = dark ? '#f8d294' : '#ae803d'

  ctx.save()
  for (let i = 0; i < (w * h) / 310; i++) {
    const x = random() * w,
      y = random() * h

    const size = 0.34 + random() ** 3 * 1.14

    ctx.fillStyle = i % 4 ? gold : dark ? '#cac5dd' : '#aa98a8'
    ctx.globalAlpha = 0.17 + random() ** 1.3 * 0.65
    ctx.fillRect(x, y, size, size)
  }

  // A broken star stream, with dark lanes between the two rims.
  const grains = [new Path2D(), new Path2D(), new Path2D()]

  for (let i = 0; i < Math.min(42000, (w * h) / 26); i++) {
    const u = random(),
      cross = (random() + random() + random() - 1.5) * 0.082

    const x = u * w

    const seam =
      0.29 -
      0.37 * u +
      0.043 * Math.sin(u * 8.2 + 0.5) +
      0.016 * noise(u * 9, 1)

    const y = (seam + cross) * h
    const gas = noise(u * 8, cross * 21) + 0.5 * noise(u * 27, cross * 57)

    const lane =
      (cross + 0.021 * noise(u * 13, 0.6) + 0.007 * noise(u * 39, 0)) / 0.019

    const mist =
      (0.25 + 0.63 * (1 - Math.exp(-lane * lane))) * (0.37 + 0.53 * gas)

    if (random() > mist) continue

    const p = grains[gas > 0.54 ? 2 : gas > 0 ? 1 : 0]

    p.moveTo(x, y)
    p.lineTo(x + 0.35 + random() * 0.42, y - 0.11)
  }

  band.lineCap = 'round'
  grains.forEach((p, i) => {
    band.strokeStyle = i === 0 ? (dark ? '#c7b6d1' : '#9a8d99') : gold
    band.lineWidth = 0.57 + i * 0.19
    band.globalAlpha = 0.17 + i * 0.12
    band.stroke(p)
  })
  for (let i = 0; i < Math.max(17, w / 24); i++) {
    const x = random() * w,
      y = random() * h

    const r = 1.1 + random() ** 2 * 3.7

    ctx.fillStyle = gold
    ctx.globalAlpha = 0.46 + random() * 0.48
    ctx.beginPath()
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + 0.09,
        d = k % 2 ? r * 0.15 : r

      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 1.34)
    }

    ctx.fill()
  }

  ctx.restore()
}

export function sunrise(
  ctx: InkContext,
  x: number,
  y: number,
  r: number,
  dark: boolean,
) {
  ctx.save()
  ctx.translate(x, y)

  const halo = ctx.createRadialGradient(0, 0, r * 0.82, 0, 0, r * 5.0)

  halo.addColorStop(0, dark ? '#ffd175cc' : '#f2b64f9c')
  halo.addColorStop(0.15, dark ? '#f9b05076' : '#f6c5737a')
  halo.addColorStop(0.45, dark ? '#db966839' : '#efc29e42')
  halo.addColorStop(1, '#efba8c00')
  ctx.fillStyle = halo
  ctx.fillRect(-5 * r, -5 * r, 10 * r, 10 * r)

  const core = ctx.createRadialGradient(0, -r * 0.09, r * 0.63, 0, 0, r * 1.09)

  core.addColorStop(0, '#fffff3')
  core.addColorStop(0.66, '#fff5c8')
  core.addColorStop(0.88, '#ffe5a4')
  core.addColorStop(1, '#ffde9400')
  ctx.fillStyle = core
  ctx.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2)
  // Two slender scraps of vapour cross the lower limb, brightest where
  // their thinning edges pass over the disc.
  ctx.scale(r, r)

  const vapour = ctx.createLinearGradient(-2.3, 0, 2.5, 0)

  vapour.addColorStop(0, '#e6b17b00')
  vapour.addColorStop(0.35, dark ? '#b8917a39' : '#d4a67b42')
  vapour.addColorStop(0.6, dark ? '#e8bb8852' : '#ebbf8c59')
  vapour.addColorStop(1, '#e6b17b00')
  ctx.fillStyle = vapour
  ctx.fill(
    new Path2D(
      'M-2.3 .68 Q-1.5 .55 -.8 .61 Q-.42 .64 .03 .57 Q.24 .55 .69 .6 Q1.05 .63 1.75 .56 Q1.02 .71 .24 .65 Q-.3 .63 -.66 .69 Q-1.22 .75 -2.3 .68Z M-1.3 .84 Q-.8 .77 -.31 .8 Q.12 .8 .51 .74 Q.93 .72 1.41 .77 Q1.88 .79 2.5 .72 Q1.95 .85 1.32 .82 Q.86 .78 .41 .83 Q.02 .9 -.55 .84Z',
    ),
  )
  ctx.restore()
}

export function sunRays(ctx: InkContext, r: number, dark: boolean) {
  ctx.save()
  ctx.translate(210, 210)
  // A soft aureole opens sideways along the horizon. The centre stays hot
  // while the corona melts into the paper around it.
  for (const [dx, dy, angle] of [
    [4.6, 0.52, -0.028],
    [2.8, 0.8, 0.2],
    [2.65, 0.7, -0.45],
  ]) {
    ctx.save()
    ctx.rotate(angle)
    ctx.scale(dx, dy)

    const glare = ctx.createRadialGradient(0, 0, 0, 0, 0, r)

    glare.addColorStop(0, dark ? '#ffe5ae80' : '#ffda9380')
    glare.addColorStop(0.3, dark ? '#f7ca8a44' : '#f7cb8840')
    glare.addColorStop(0.72, dark ? '#edc39112' : '#efc38d12')
    glare.addColorStop(1, '#efc08d00')
    ctx.fillStyle = glare
    ctx.fillRect(-r, -r, r * 2, r * 2)
    ctx.restore()
  }

  ctx.restore()
}

export function birds(
  ctx: InkContext,
  x: number,
  y: number,
  phase: number,
  dark: boolean,
) {
  ctx.save()
  ctx.translate(x, y)
  ctx.fillStyle = dark ? '#e8c99e' : '#826f63'
  for (const [dx, dy, s, tilt] of [
    [0, 0, 0.58, 0.15],
    [15, -5, 0.76, -0.12],
    [32, -4, 0.52, 0.22],
    [49, -10, 0.4, -0.21],
    [60, -16, 0.32, -0.14],
    [20, 4, 0.46, 0.27],
    [9, 9, 0.31, -0.1],
  ]) {
    ctx.save()
    ctx.translate(dx, dy)
    ctx.rotate(tilt)
    ctx.scale(s, s)

    const beat = Math.sin(phase * 2 + dx * 0.21)
    const glide = 0.58 + 0.42 * Math.sin(phase + dy * 0.13)
    const wing = 7 * beat * glide

    ctx.beginPath()
    ctx.moveTo(-8, -1.5 + wing)
    ctx.quadraticCurveTo(-3.4, -2 + wing * 0.25, 0, 0.6)
    ctx.quadraticCurveTo(2.9, -4.4 + wing * 0.36, 7.5, -5 + wing * 1.28)
    ctx.quadraticCurveTo(3.4, -2.6 + wing * 0.39, 0.5, 2)
    ctx.quadraticCurveTo(-3, -0.4 + wing * 0.23, -8, -1.5 + wing)
    ctx.fill()
    ctx.restore()
  }

  ctx.restore()
}
