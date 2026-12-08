import { animateClouds } from './cloud-wind'
import { observeClouds } from './motion'
import type {
  SceneLayer,
  PaintStage,
  Palette,
  SunriseJob,
  SunriseUpdate,
} from './layers'

export function mountSunrise(art: HTMLElement) {
  const ratio = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1))

  const canvases = Array.from(
    art.querySelectorAll<HTMLCanvasElement>('canvas[data-layer]'),
  )

  const transferred: HTMLCanvasElement[] = []
  let localPaint: AbortController | undefined
  let worker: Worker | undefined
  let mounted = true
  let stopObserving: (() => void) | undefined
  let localWind: ReturnType<typeof animateClouds> | undefined

  function canvasFor(layer: SceneLayer, palette: Palette) {
    return art.querySelector<HTMLCanvasElement>(
      `[data-palette="${palette}"] canvas[data-layer="${layer}"]`,
    )!
  }

  function showWind(palette: Palette, visible: boolean) {
    canvasFor('cloud-wind', palette).hidden = !visible
    canvasFor('cloud-sea', palette).hidden = visible
  }

  function present(stage: PaintStage) {
    if (!mounted) return

    if (stage === 'sky') art.dataset.skyReady = ''
    if (stage === 'landscape') {
      art.dataset.landscapeReady = ''
      stopObserving = observeClouds(art, (palette) => {
        if (worker) worker.postMessage({ palette })
        else localWind?.select(palette)
      })
    }
    if (stage === 'rings') art.dataset.ready = ''
  }

  async function useLocal() {
    worker?.terminate()
    worker = undefined
    stopObserving?.()
    if (!mounted) return

    // After transfer the DOM canvas cannot acquire a local 2D context again.
    for (const canvas of transferred) {
      const replacement = canvas.cloneNode(false) as HTMLCanvasElement

      replacement.hidden = canvas.dataset.layer === 'cloud-wind'
      canvas.replaceWith(replacement)
    }

    const { paintSunrise } = await import('./paint')

    if (!mounted) return

    localPaint = new AbortController()
    localWind = animateClouds(canvasFor, showWind)

    await paintSunrise(ratio, canvasFor, present, localPaint.signal)
  }

  if (
    typeof Worker !== 'undefined' &&
    typeof canvases[0]?.transferControlToOffscreen === 'function'
  ) {
    try {
      worker = new Worker(new URL('./sunrise.worker.ts', import.meta.url), {
        type: 'module',
      })

      worker.onmessage = ({ data }: MessageEvent<SunriseUpdate>) => {
        if (typeof data === 'object') showWind(data.palette, data.wind)
        else if (data === 'failed') void useLocal()
        else present(data)
      }
      worker.onerror = (event) => {
        event.preventDefault()
        void useLocal()
      }

      const sheets = canvases.map((canvas) => {
        const surface = canvas.transferControlToOffscreen()

        transferred.push(canvas)

        return {
          layer: canvas.dataset.layer as SceneLayer,
          palette: canvas.closest<HTMLElement>('[data-palette]')!.dataset
            .palette as Palette,
          canvas: surface,
        }
      })

      const job: SunriseJob = { ratio, sheets }

      worker.postMessage(
        job,
        sheets.map((sheet) => sheet.canvas),
      )
    } catch {
      void useLocal()
    }
  } else {
    void useLocal()
  }

  return () => {
    mounted = false
    stopObserving?.()
    localPaint?.abort()
    localWind?.dispose()
    worker?.terminate()
  }
}
