import type { WorkerRequest, WorkerResponse, YardInput } from './types'
import type { YardLocale } from './i18n'
import { bindPanel, palette, present } from './presentation'

const createWorker = () =>
  new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })

// Keep real HTML controls in the figure. Only input, viewport measurements
// and small HUD updates cross the thread boundary; the scene stays put.
export function startEmbedded(
  canvas: HTMLCanvasElement,
  locale: YardLocale,
  makeWorker: () => Pick<
    Worker,
    'postMessage' | 'terminate' | 'addEventListener'
  > = createWorker,
): Promise<(locale: YardLocale) => void> {
  if (!canvas.transferControlToOffscreen)
    return Promise.reject(
      new Error(
        'Open the standalone map to explore this town in your browser.',
      ),
    )

  const stage = canvas.parentElement!
  const surface = canvas.transferControlToOffscreen()
  const worker = makeWorker()
  const send = (request: WorkerRequest) => worker.postMessage(request)

  const viewport = () => ({
    width: stage.clientWidth,
    height: stage.clientHeight,
  })

  const lifetime = new AbortController()
  let intersection: IntersectionObserver | undefined
  let resize: ResizeObserver | undefined

  const stop = () => {
    lifetime.abort()
    intersection?.disconnect()
    resize?.disconnect()
    worker.terminate()
  }

  return new Promise((resolve, reject) => {
    function fail(message: string) {
      stop()
      reject(new Error(message))
    }

    worker.addEventListener('error', (event) =>
      fail(event.message || 'The town could not be loaded.'),
    )
    worker.addEventListener(
      'message',
      ({ data }: MessageEvent<WorkerResponse>) => {
        if (data.type === 'error') return fail(data.message)
        if (data.type === 'display') {
          for (const change of data.changes) present(...change)
        }
        if (data.type === 'ready') {
          bindPanel(
            (key, value) => send({ type: 'command', key, value }),
            lifetime.signal,
          )
          bindInput(canvas, send, lifetime.signal)
          resolve((locale) => send({ type: 'locale', locale, ...viewport() }))
        }
      },
    )

    let inView = true

    const visibility = () =>
      send({ type: 'visibility', visible: inView && !document.hidden })

    if (window.IntersectionObserver) {
      intersection = new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting
        visibility()
      })
      intersection.observe(canvas)
    }

    document.addEventListener('visibilitychange', visibility, {
      signal: lifetime.signal,
    })
    resize = new ResizeObserver(() => send({ type: 'resize', ...viewport() }))
    resize.observe(stage)
    window.addEventListener(
      'pagehide',
      (event) => {
        if (!event.persisted) stop()
      },
      { signal: lifetime.signal },
    )
    worker.postMessage(
      {
        type: 'init',
        locale,
        canvas: surface,
        ...viewport(),
        dpr: devicePixelRatio,
        colors: palette(),
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      } satisfies WorkerRequest,
      [surface],
    )
  })
}

function bindInput(
  canvas: HTMLCanvasElement,
  send: (request: WorkerRequest) => void,
  signal: AbortSignal,
) {
  function forward(e: PointerEvent | WheelEvent | KeyboardEvent) {
    const fields: YardInput = {
      type: e.type,
      buttonTarget: e.target instanceof Element && !!e.target.closest('button'),
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
    }

    if ('clientX' in e) {
      const rect = canvas.getBoundingClientRect()

      fields.clientX = fields.pageX = e.clientX - rect.left
      fields.clientY = fields.pageY = e.clientY - rect.top
      fields.button = e.button
      fields.buttons = e.buttons
    }
    if ('pointerId' in e) {
      fields.pointerId = e.pointerId
      fields.pointerType = e.pointerType
    }
    if ('deltaX' in e) {
      fields.deltaX = e.deltaX
      fields.deltaY = e.deltaY
      fields.deltaMode = e.deltaMode
    }
    if ('key' in e) {
      fields.key = e.key
      fields.code = e.code
      fields.repeat = e.repeat
    }

    send({ type: 'input', event: fields })
  }

  for (const type of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'pointerleave',
    'wheel',
  ] as const)
    canvas.addEventListener(
      type,
      (e) => {
        if (type === 'pointerdown' && 'pointerId' in e) {
          canvas.focus()
          canvas.setPointerCapture(e.pointerId)
        }
        if (type === 'wheel') e.preventDefault()

        forward(e)
      },
      { signal, passive: false },
    )

  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  for (const type of ['keydown', 'keyup'] as const)
    window.addEventListener(
      type,
      (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return
        if (
          e.key === ' ' &&
          e.target instanceof Element &&
          e.target.closest('button')
        )
          return
        if (e.key === ' ' || e.key === 'Home' || e.key.startsWith('Arrow'))
          e.preventDefault()

        forward(e)
      },
      { signal },
    )
}
