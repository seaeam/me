import { factoryPainter } from './factory'

type Draw = ReturnType<typeof factoryPainter>
type Frame = Parameters<Draw>

export type FactoryMessage =
  | { type: 'init'; width: number; height: number; ratio: number }
  | { type: 'frame'; frame: Frame }

export function factoryRenderer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ratio: number,
): { paint: Draw; dispose(): void } {
  const fallback = () => factoryPainter(ctx, width, height, ratio)

  if (
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    !OffscreenCanvas.prototype.transferToImageBitmap
  )
    return { paint: fallback(), dispose() {} }

  let worker: Worker

  try {
    worker = new Worker(new URL('./factory.worker.ts', import.meta.url), {
      type: 'module',
    })
  } catch {
    return { paint: fallback(), dispose() {} }
  }

  let local: Draw | undefined
  let inFlight = false
  let latest: Frame | undefined
  let lastRequested: Frame | undefined
  let disposed = false

  // Only the most recent camera position is needed while a previous frame is drawing.
  function send() {
    if (!inFlight && latest) {
      inFlight = true
      worker.postMessage({
        type: 'frame',
        frame: latest,
      } satisfies FactoryMessage)
      latest = undefined
    }
  }

  function useFallback() {
    if (disposed || local) return

    worker.terminate()
    local = fallback()
    if (lastRequested) local(...lastRequested)
  }

  worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
    if (!data) {
      useFallback()

      return
    }
    if (!disposed && !local) {
      ctx.clearRect(0, 0, width, height)
      ctx.drawImage(data, 0, 0, width, height)
    }

    data.close()
    inFlight = false
    if (!disposed && !local) send()
  }
  worker.onerror = (event) => {
    event.preventDefault()
    useFallback()
  }
  worker.postMessage({
    type: 'init',
    width,
    height,
    ratio,
  } satisfies FactoryMessage)

  return {
    paint(...args) {
      if (local) {
        local(...args)

        return
      }

      lastRequested = latest = args
      send()
    },
    dispose() {
      disposed = true
      worker.terminate()
    },
  }
}
