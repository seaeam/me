import {
  palette,
  present,
} from '@/pages/post/components/factory-yard/presentation'
import type { CampusFigure, Locale } from '../page-types'
import type { MapIndex, SceneSource } from './scene-data'
import { availableSpace, listenKeys, observeViewport } from './view-host'
import type { ViewOptions } from './view'

type Events = Omit<ViewOptions, 'actors' | 'host'> & {
  onIndex(index: MapIndex): void
  onError(): void
}

export function startCampusWorker(
  canvas: HTMLCanvasElement,
  land: HTMLCanvasElement,
  source: SceneSource,
  events: Events,
  signal: AbortSignal,
): Promise<CampusFigure | null> {
  const viewport = canvas.parentElement!

  const worker = new Worker(new URL('./campus-worker.ts', import.meta.url), {
    type: 'module',
  })

  const lifetime = new AbortController()

  const send = (type: string, fields = {}) =>
    worker.postMessage({ type, ...fields })

  const layout = () => {
    const { width, height } = viewport.getBoundingClientRect()

    return {
      width,
      height,
      space: availableSpace(viewport),
      dpr: window.devicePixelRatio || 1,
    }
  }

  return new Promise((resolve, reject) => {
    let ready = false
    let disconnect: (() => void) | undefined

    const dispose = () => {
      if (lifetime.signal.aborted) return

      lifetime.abort()
      disconnect?.()
      worker.terminate()
      signal.removeEventListener('abort', abort)
    }

    const abort = () => {
      dispose()
      reject(signal.reason)
    }

    const fail = (error: Error) => {
      dispose()
      if (ready) events.onError()
      else reject(error)
    }

    signal.addEventListener('abort', abort, { once: true })

    const command = <K extends keyof CampusFigure>(
      name: K,
      ...args: Parameters<CampusFigure[K]>
    ) => send('command', { name, args })

    const figure: CampusFigure = {
      locate: (...args) => command('locate', ...args),
      showFloor: (floor) => command('showFloor', floor),
      inspect: (room) => command('inspect', room),
      showStops: (...args) => command('showStops', ...args),
      zoomBy: (zoom) => command('zoomBy', zoom),
      home: () => command('home'),
      togglePause: () => command('togglePause'),
      toggleFollow: () => command('toggleFollow'),
      updateInk: () => send('palette', { colors: palette() }),
      clearSelection: () => command('clearSelection'),
      cycleDay: () => command('cycleDay'),
      skip: () => command('skip'),
      setLocale: (locale: Locale) => command('setLocale', locale),
      dispose,
    }

    worker.addEventListener('error', (event) => fail(new Error(event.message)))
    worker.addEventListener(
      'message',
      ({ data }) => {
        switch (data.type) {
          case 'error':
            fail(new Error(data.message))
            break
          case 'empty':
            dispose()
            resolve(null)
            break
          case 'index':
            events.onIndex(data.index)
            break
          case 'ready':
            ready = true
            figure.setLocale(events.language())
            resolve(figure)
            break
          case 'state':
            events.onState(data.value)
            break
          case 'select':
            events.onSelect(data.value)
            break
          case 'pins':
            events.onStopPositions(data.value)
            break
          case 'closeStops':
            events.onCloseStops?.()
            break
          case 'display':
            for (const [key, value] of data.changes) present(key, value)

            break
        }
      },
      { signal: lifetime.signal },
    )

    try {
      const surface = canvas.transferControlToOffscreen()
      const ground = land.transferControlToOffscreen()

      worker.postMessage(
        {
          type: 'init',
          source,
          canvas: surface,
          land: ground,
          layout: layout(),
          locale: events.language(),
          colors: palette(),
          visible: !document.hidden,
          reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        },
        [surface, ground],
      )

      const resize = () => send('layout', { layout: layout() })

      const unobserve = observeViewport(viewport, resize, resize, (visible) =>
        send('visibility', { visible }),
      )

      const unbind = listenKeys(canvas, (key) => {
        if (!ready) return false

        send('key', { key })

        return (
          key.key === ' ' ||
          key.key === 'Home' ||
          (key.focused && key.key === 'Enter') ||
          (!key.shiftKey && key.key.startsWith('Arrow'))
        )
      })

      disconnect = () => {
        unobserve()
        unbind()
      }

      function input(e: PointerEvent | WheelEvent) {
        const rect = viewport.getBoundingClientRect()

        if (e.type === 'pointerdown' && 'pointerId' in e) {
          canvas.focus({ preventScroll: true })
          viewport.setPointerCapture(e.pointerId)
        }
        if (e.type === 'wheel') e.preventDefault()

        const x = e.clientX - rect.left,
          y = e.clientY - rect.top

        send('input', {
          event: {
            type: e.type,
            clientX: x,
            clientY: y,
            pageX: x,
            pageY: y,
            button: e.button,
            buttons: e.buttons,
            ctrlKey: e.ctrlKey,
            metaKey: e.metaKey,
            shiftKey: e.shiftKey,
            ...('pointerId' in e
              ? {
                  pointerId: e.pointerId,
                  pointerType: e.pointerType,
                  isPrimary: e.isPrimary,
                }
              : { deltaX: e.deltaX, deltaY: e.deltaY, deltaMode: e.deltaMode }),
          },
        })
      }

      for (const type of [
        'pointerdown',
        'pointermove',
        'pointerup',
        'pointercancel',
        'pointerleave',
        'wheel',
      ] as const)
        viewport.addEventListener(type, input, {
          signal: lifetime.signal,
          passive: type !== 'wheel',
        })

      viewport.addEventListener('contextmenu', (e) => e.preventDefault(), {
        signal: lifetime.signal,
      })
    } catch (error) {
      dispose()
      reject(error)
    }
  })
}
