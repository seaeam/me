import { paperStock } from './artwork'
import { frameQueue, initialBinding, sameView, type Frame } from './render'
import { journey } from './timing'

export function mountBook(
  canvas: HTMLCanvasElement,
  screen: HTMLCanvasElement,
  night: boolean,
  ready: () => void,
  fail: () => void,
) {
  const bounds = () => ({
    width: canvas.parentElement!.clientWidth,
    height: canvas.parentElement!.clientHeight,
    ratio: Math.min(devicePixelRatio, 2),
  })

  let worker: Worker | undefined
  let local: ReturnType<typeof import('./stage').createStage> | undefined
  let film: ReturnType<typeof import('./film').cinema> | undefined
  let preload: Promise<void> | undefined
  let view = bounds()
  let marks = 0
  let alive = true
  let frame: Frame = { t: 0, time: 0, night }
  const queue = frameQueue<Frame>((value) => worker!.postMessage(value))

  function prepareStory() {
    preload ??= import('./film')
      .then(({ cinema }) => {
        if (!alive) return

        film = cinema(screen)
        film.resize()
        film.paint(frame.t, frame.time, frame.night)

        const scenes = film.prepare(frame.night)

        function prepareNext() {
          if (!alive || scenes.next().done) return

          schedule()
        }

        function schedule() {
          if (typeof requestIdleCallback === 'function')
            requestIdleCallback(prepareNext)
          else setTimeout(prepareNext, 120)
        }

        schedule()
      })
      .catch(fail)
  }

  if (
    canvas.transferControlToOffscreen &&
    typeof Worker !== 'undefined' &&
    typeof OffscreenCanvas !== 'undefined' &&
    typeof WebGL2RenderingContext !== 'undefined'
  ) {
    worker = new Worker(new URL('./stage.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onerror = fail
    worker.onmessage = ({ data }) => {
      if (data === 'done') queue.done()
      else if (data === 'ready') ready()
      else if (data === 'failed') fail()
      else {
        if (marks === 96) {
          performance.clearMarks('folio:render')
          marks = 0
        }

        performance.mark('folio:render', { detail: data })
        marks++
      }
    }

    const surface = canvas.transferControlToOffscreen()

    worker.postMessage({ canvas: surface, view, night }, [surface])
  } else {
    void Promise.all([import('./stage'), paperStock()])
      .then(([{ createStage }]) => {
        if (!alive) return

        local = createStage(canvas)
        local.resize(view)
        local.paint(initialBinding(frame.t), 0, frame.night)
        ready()
      })
      .catch(fail)
  }

  return {
    paint(t: number, time: number, night: boolean) {
      const { bookVisible, filmVisible, binding } = journey(t)

      frame = { t, time, night }
      if (bookVisible) {
        if (worker) queue.offer(frame)
        else if (local) {
          local.paint(t, time, night)
          local.preload(binding)
        }
      }
      if (t > 0.12 && !preload) prepareStory()
      if (filmVisible) film?.paint(t, time, night)
    },
    resize() {
      const next = bounds()

      if (sameView(next, view)) return

      view = next

      worker?.postMessage(view)
      local?.resize(view)
      film?.resize()
    },
    dispose() {
      alive = false
      worker?.terminate()
      local?.dispose()
    },
  }
}
