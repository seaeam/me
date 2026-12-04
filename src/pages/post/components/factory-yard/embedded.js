import { bindPanel, palette, present } from './presentation'

const createWorker = () =>
  new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })

// Keep real HTML controls in the figure. Only input, viewport measurements
// and small HUD updates cross the thread boundary; the scene stays put.
export function startEmbedded(canvas, locale, makeWorker = createWorker) {
  if (!canvas.transferControlToOffscreen)
    return Promise.reject(
      new Error(
        'Open the standalone map to explore this town in your browser.',
      ),
    )

  const stage = canvas.parentElement
  const surface = canvas.transferControlToOffscreen()
  const worker = makeWorker()
  const send = (type, fields = {}) => worker.postMessage({ type, ...fields })

  const viewport = () => ({
    width: stage.clientWidth,
    height: stage.clientHeight,
  })

  const lifetime = new AbortController()
  let intersection
  let resize

  const stop = () => {
    lifetime.abort()
    intersection?.disconnect()
    resize?.disconnect()
    worker.terminate()
  }

  return new Promise((resolve, reject) => {
    function fail(message) {
      stop()
      reject(new Error(message))
    }

    worker.addEventListener('error', (event) =>
      fail(event.message || 'The town could not be loaded.'),
    )
    worker.addEventListener('message', ({ data }) => {
      if (data.type === 'error') return fail(data.message)
      if (data.type === 'display') {
        for (const [key, value] of data.changes) present(key, value)
      }
      if (data.type === 'ready') {
        bindPanel(
          (key, value) => send('command', { key, value }),
          lifetime.signal,
        )
        bindInput(canvas, send, lifetime.signal)
        resolve((locale) => send('locale', { locale, ...viewport() }))
      }
    })

    let inView = true

    const visibility = () =>
      send('visibility', { visible: inView && !document.hidden })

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
    resize = new ResizeObserver(() => send('resize', viewport()))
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
      },
      [surface],
    )
  })
}

function bindInput(canvas, send, signal) {
  function forward(e) {
    const rect = canvas.getBoundingClientRect()

    const fields = {
      type: e.type,
      buttonTarget: !!e.target.closest?.('button'),
    }

    for (const name of [
      'pointerId',
      'pointerType',
      'button',
      'buttons',
      'deltaX',
      'deltaY',
      'deltaMode',
      'key',
      'code',
      'ctrlKey',
      'metaKey',
      'shiftKey',
      'altKey',
      'repeat',
    ])
      fields[name] = e[name]

    fields.clientX = fields.pageX = e.clientX - rect.left
    fields.clientY = fields.pageY = e.clientY - rect.top
    send('input', { event: fields })
  }

  for (const type of [
    'pointerdown',
    'pointermove',
    'pointerup',
    'pointercancel',
    'pointerleave',
    'wheel',
  ])
    canvas.addEventListener(
      type,
      (e) => {
        if (type === 'pointerdown') {
          canvas.focus()
          canvas.setPointerCapture(e.pointerId)
        }
        if (type === 'wheel') e.preventDefault()

        forward(e)
      },
      { signal, passive: false },
    )

  canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
  for (const type of ['keydown', 'keyup'])
    window.addEventListener(
      type,
      (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return
        if (e.key === ' ' && e.target.closest?.('button')) return
        if (e.key === ' ' || e.key === 'Home' || e.key.startsWith('Arrow'))
          e.preventDefault()

        forward(e)
      },
      { signal },
    )
}
