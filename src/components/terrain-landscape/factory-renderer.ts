import { factoryPainter, prepareFactory } from './factory'
import { revealedPainter } from './reveal'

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
  opening?: HTMLImageElement,
) {
  let worker: Worker | undefined
  let local: Draw | undefined
  let bitmap: ImageBitmap | undefined
  let pending: Frame | undefined
  let lastRequested: Frame | undefined
  let inFlight = false
  let disposed = false
  let preparationFrame = 0

  // Both sources use the same grain mask and reveal clock. A late worker
  // replaces the ink inside the visible area without skipping the entrance.
  const reveal =
    opening &&
    revealedPainter(ctx, width, height, () => {
      if (bitmap) ctx.drawImage(bitmap, 0, 0, width, height)
      else if (opening.naturalWidth > 1)
        ctx.drawImage(
          opening,
          0,
          0,
          width,
          (width * opening.naturalHeight) / opening.naturalWidth,
        )
    })

  function showOpening() {
    // Reduced motion requests only one frame, possibly before the image loads.
    if (!bitmap && !local && lastRequested?.[3] === 1)
      reveal?.(...lastRequested)
  }

  opening?.addEventListener('load', showOpening)

  function useFallback() {
    worker?.terminate()
    worker = undefined

    if (!opening) {
      local = factoryPainter(ctx, width, height, ratio)
      if (lastRequested) local(...lastRequested)

      return
    }

    const preparation = prepareFactory(ctx, width, height, ratio)

    function prepare() {
      const deadline = performance.now() + 4
      let result = preparation.next()

      while (!result.done && performance.now() < deadline)
        result = preparation.next()

      if (result.done) {
        local = result.value
        if (lastRequested) local(...lastRequested)
      } else preparationFrame = requestAnimationFrame(prepare)
    }

    preparationFrame = requestAnimationFrame(prepare)
  }

  function send() {
    if (!worker || inFlight || !pending) return

    inFlight = true

    const [time, x, y] = pending

    worker.postMessage({
      type: 'frame',
      frame: reveal ? [time, x, y, 1] : pending,
    } satisfies FactoryMessage)
    pending = undefined
  }

  if (
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'
  ) {
    try {
      worker = new Worker(new URL('./factory.worker.ts', import.meta.url), {
        type: 'module',
      })
    } catch {
      // The local painter also supports browsers that restrict module workers.
    }
  }

  if (worker) {
    worker.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => {
      if (disposed || !worker) {
        data?.close()

        return
      }
      if (!data) {
        useFallback()

        return
      }

      if (reveal) {
        bitmap?.close()
        bitmap = data
        if (lastRequested?.[3] === 1) reveal(...lastRequested)
      } else {
        ctx.clearRect(0, 0, width, height)
        ctx.drawImage(data, 0, 0, width, height)
        data.close()
      }

      inFlight = false
      send()
    }
    worker.onerror = (event) => {
      event.preventDefault()
      if (!disposed && worker) useFallback()
    }
    worker.postMessage({
      type: 'init',
      width,
      height,
      ratio,
    } satisfies FactoryMessage)
  } else useFallback()

  return {
    get ready() {
      return !opening || opening.naturalWidth > 1 || !!bitmap || !!local
    },
    paint(...args: Frame) {
      lastRequested = args
      if (local) {
        local(...args)

        return
      }
      if (reveal && (!bitmap || args[3] < 1)) reveal(...args)

      pending = args
      send()
    },
    dispose() {
      disposed = true
      worker?.terminate()
      opening?.removeEventListener('load', showOpening)
      bitmap?.close()
      cancelAnimationFrame(preparationFrame)
    },
  }
}
