import {
  factorySheet,
  type YardContext as InkContext,
} from '@/components/terrain-landscape/factory-surface'
import { scarfWindow } from './layers'

export function hemLift(loose: number, phase: number) {
  const lag = loose * 1.9

  return (
    loose *
    (3.3 * Math.sin(phase) * Math.cos(lag) -
      3.3 * Math.sin(phase * 2) * Math.sin(lag))
  )
}

// Bake the ink into a narrow filmstrip once. Every column gets a later wind
// phase as it approaches the free tips; the four pixels at the knot stay put.
export function scarfStrip(ctx: InkContext, paint: (ink: InkContext) => void) {
  const { x, y, width, frames } = scarfWindow
  const density = ctx.canvas.width / width
  const stamp = factorySheet(ctx.canvas.width, ctx.canvas.height / frames)
  const ink = stamp.getContext('2d')!

  ink.scale(density, density)
  ink.translate(-x, -y)
  paint(ink)

  ctx.resetTransform()
  for (let frame = 0; frame < frames; frame++) {
    const phase = (frame * Math.PI * 2) / frames

    for (let col = 0; col < stamp.width; col++) {
      const loose = Math.min(1, Math.max(0, (54 - col / density) / 49))
      const lift = hemLift(loose, phase) * density

      ctx.drawImage(
        stamp,
        col,
        0,
        1,
        stamp.height,
        col,
        frame * stamp.height + lift,
        1,
        stamp.height,
      )
    }
  }
}
