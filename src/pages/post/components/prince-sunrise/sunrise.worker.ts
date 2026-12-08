import type { Layer, PaintedLayer, Palette } from './layers'
import { paintSunrise } from './paint'

self.onmessage = ({ data: ratio }: MessageEvent<number>) => {
  const sheets: { layer: Layer; palette: Palette; canvas: OffscreenCanvas }[] =
    []

  paintSunrise(ratio, (layer, palette) => {
    const canvas = new OffscreenCanvas(1, 1)

    sheets.push({ layer, palette, canvas })

    return canvas
  })

  const painted: PaintedLayer[] = sheets.map(({ layer, palette, canvas }) => ({
    layer,
    palette,
    bitmap: canvas.transferToImageBitmap(),
  }))

  self.postMessage(painted, { transfer: painted.map(({ bitmap }) => bitmap) })
}
