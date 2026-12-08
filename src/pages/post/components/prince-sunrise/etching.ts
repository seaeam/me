import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'

type Drawing = {
  width: number
  rim: string
  marks: string
  grain: string
  flower?: string
  washes?: { color: string; path: string }[]
}

// The source data is pen paths and grain positions, in the drawing's local units.
export function paintEtching(
  ctx: InkContext,
  drawing: Drawing,
  width: number,
  paper: string,
  ink: string,
  accent: string,
  region?: Path2D,
) {
  const scale = width / drawing.width
  const rim = new Path2D(drawing.rim)

  ctx.save()
  ctx.scale(scale, scale)
  if (region) ctx.clip(region, 'evenodd')

  ctx.fillStyle = paper
  ctx.fill(rim, 'evenodd')
  for (const wash of drawing.washes ?? []) {
    ctx.fillStyle = wash.color
    ctx.globalAlpha = 0.64
    ctx.fill(new Path2D(wash.path), 'evenodd')
  }

  ctx.globalAlpha = 1
  if (drawing.flower) {
    ctx.fillStyle = '#ce596b'
    ctx.fill(new Path2D(drawing.flower), 'evenodd')
  }

  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.strokeStyle = ink
  ctx.lineWidth = 0.8 / scale
  ctx.setLineDash([2.6 / scale, 0.74 / scale])
  ctx.stroke(rim)
  ctx.setLineDash([])
  ctx.lineWidth = 0.39 / scale
  ctx.globalAlpha = 0.78
  ctx.stroke(new Path2D(drawing.marks))
  ctx.globalAlpha = 0.52
  ctx.lineWidth = 0.59 / scale
  ctx.stroke(new Path2D(drawing.grain))
  if (drawing.flower) {
    ctx.strokeStyle = accent
    ctx.globalAlpha = 0.91

    const petals = new Path2D(drawing.flower)

    ctx.stroke(petals)
  }

  ctx.restore()
}
