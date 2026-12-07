import { drawingCanvas, type GroundContext } from './drawing-canvas'

type GroundInk = Record<string, string>
interface TerrainView {
  width: number
  height: number
  ratio: number
  x: number
  y: number
  zoom: number
  ink: GroundInk
  dusk: number
}
interface TerrainPainter {
  draw(ctx: GroundContext, zoom: number, ink: GroundInk): void
}

// The animated WebGL layer shares the camera with this cached terrain drawing.
// Keep a margin around the visible area so following a walker can reuse it too.
function groundRaster(grounds: TerrainPainter) {
  const paper = drawingCanvas()
  const ctx = paper.getContext('2d')

  if (!ctx) throw new Error('Canvas unavailable')

  const margin = 72

  let previous:
    Pick<TerrainView, 'x' | 'y' | 'zoom' | 'ink' | 'ratio'> | undefined

  return (
    target: GroundContext,
    { width, height, ratio, x, y, zoom }: TerrainView,
    ink: GroundInk,
  ) => {
    const fullWidth = Math.round((width + margin * 2) * ratio)
    const fullHeight = Math.round((height + margin * 2) * ratio)

    if (
      !previous ||
      previous.zoom !== zoom ||
      previous.ink !== ink ||
      previous.ratio !== ratio ||
      paper.width !== fullWidth ||
      paper.height !== fullHeight ||
      Math.abs(x - previous.x) > margin ||
      Math.abs(y - previous.y) > margin
    ) {
      paper.width = fullWidth
      paper.height = fullHeight
      previous = { x, y, zoom, ink, ratio }
      ctx.setTransform(
        ratio * zoom,
        0,
        0,
        ratio * zoom,
        (x + margin) * ratio,
        (y + margin) * ratio,
      )
      grounds.draw(ctx, zoom, ink)
    }

    target.drawImage(
      paper,
      x - previous.x - margin,
      y - previous.y - margin,
      paper.width / ratio,
      paper.height / ratio,
    )
  }
}

export function paperLayer(grounds: TerrainPainter, nightInk: GroundInk) {
  const daylight = groundRaster(grounds)
  const night = groundRaster(grounds)

  return {
    draw(target: GroundContext, view: TerrainView) {
      if (view.dusk < 1) daylight(target, view, view.ink)
      if (view.dusk <= 0) return

      const alpha = target.globalAlpha

      target.globalAlpha = alpha * view.dusk
      night(target, view, nightInk)
      target.globalAlpha = alpha
    },
  }
}
