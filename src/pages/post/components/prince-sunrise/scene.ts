import { stirClouds } from './cloud-wind'
import type { Layer, PaintedLayer, Palette } from './layers'

export function mountSunrise(art: HTMLElement) {
  const ratio = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1))
  let worker: Worker | undefined
  let mounted = true
  let stopWind: (() => void) | undefined

  function ready() {
    art.dataset.ready = ''
    stopWind = stirClouds(art)
  }

  function canvasFor(layer: Layer, palette: Palette) {
    return art.querySelector<HTMLCanvasElement>(
      `[data-palette="${palette}"] canvas[data-layer="${layer}"]`,
    )!
  }

  async function useLocal() {
    worker?.terminate()
    worker = undefined

    const { paintSunrise } = await import('./paint')

    if (mounted) {
      paintSunrise(ratio, canvasFor)
      ready()
    }
  }

  if (
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof OffscreenCanvas.prototype.transferToImageBitmap === 'function'
  ) {
    try {
      worker = new Worker(new URL('./sunrise.worker.ts', import.meta.url), {
        type: 'module',
      })
    } catch {
      // The local painter also supports browsers that restrict module workers.
    }
  }

  if (worker) {
    worker.onmessage = ({ data }: MessageEvent<PaintedLayer[]>) => {
      for (const { layer, palette, bitmap } of data) {
        if (mounted) {
          const canvas = canvasFor(layer, palette)

          canvas.width = bitmap.width
          canvas.height = bitmap.height
          canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
        }

        bitmap.close()
      }

      if (mounted) ready()

      worker?.terminate()
      worker = undefined
    }
    worker.onerror = (event) => {
      event.preventDefault()
      void useLocal()
    }
    worker.postMessage(ratio)
  } else {
    void useLocal()
  }

  return () => {
    mounted = false
    stopWind?.()
    worker?.terminate()
  }
}
