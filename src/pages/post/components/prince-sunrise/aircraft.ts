import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import biplane from '@/assets/prince/biplane.json'
import { paintEtching } from './etching'

export function airframe(ctx: InkContext, dark: boolean) {
  // Remove the exposed blade from the etching. The rear strut continues
  // behind its tip and joins the two fixed wings.
  const hull = new Path2D(
    'M305 84 Q318 65 334 52 L351 43 L355 43 L355 50 Q341 72 315 86 L307 91Z',
  )

  hull.rect(-2, -2, biplane.width + 4, biplane.height + 4)

  const ink = dark ? '#c2b7a4' : '#a99d87'

  paintEtching(
    ctx,
    biplane,
    92,
    dark ? '#292934' : '#fffcf4',
    ink,
    dark ? '#e7c48a' : '#b28738',
    hull,
  )
  ctx.save()
  ctx.scale(92 / biplane.width, 92 / biplane.width)
  ctx.strokeStyle = ink
  ctx.lineWidth = 2.2
  ctx.stroke(new Path2D('M343 45 L341 65'))
  ctx.restore()
}

export function propeller(ctx: InkContext, dark: boolean) {
  ctx.translate(92 * 0.785, ((92 * biplane.height) / biplane.width) * 0.474)
  ctx.fillStyle = dark ? '#e1c89a' : '#a38a63'

  const blade = new Path2D(
    'M0 0 Q-1.4 -2 -.85 -9 Q-.5 -14.5 .6 -15 Q1.6 -14 1.1 -8 L.45 0Z',
  )

  for (let i = 0; i < 2; i++) {
    ctx.fill(blade)
    ctx.rotate(Math.PI)
  }

  ctx.beginPath()
  ctx.arc(0, 0, 1.3, 0, Math.PI * 2)
  ctx.fill()
}
