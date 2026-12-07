import { factoryPainter } from './factory'
import type { FactoryMessage } from './factory-renderer'

let canvas: OffscreenCanvas
let paint: ReturnType<typeof factoryPainter>

self.onmessage = ({ data }: MessageEvent<FactoryMessage>) => {
  if (data.type === 'init') {
    const { width, height, ratio } = data

    canvas = new OffscreenCanvas(
      Math.round(width * ratio),
      Math.round(height * ratio),
    )

    const ctx = canvas.getContext('2d')

    if (!ctx) {
      self.postMessage(null)

      return
    }

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    paint = factoryPainter(ctx, width, height, ratio)

    return
  }
  if (!paint) return

  paint(...data.frame)

  const bitmap = canvas.transferToImageBitmap()

  self.postMessage(bitmap, { transfer: [bitmap] })
}
