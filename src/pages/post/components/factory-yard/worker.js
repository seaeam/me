import { configure, platform } from './platform'
import monoFont from '@/assets/fonts/dm-mono-latin-500.woff2?url'

const stage = { clientWidth: 0, clientHeight: 0 }
const keys = new EventTarget()

const input = Object.assign(new EventTarget(), {
  ownerDocument: keys,
  getRootNode: () => keys,
  style: {},
  setPointerCapture() {},
  releasePointerCapture() {},
  getBoundingClientRect: () => ({
    left: 0,
    top: 0,
    width: stage.clientWidth,
    height: stage.clientHeight,
  }),
})

Object.defineProperties(input, {
  clientWidth: { get: () => stage.clientWidth },
  clientHeight: { get: () => stage.clientHeight },
})

let visible = true
let nextFrame
let frameId

function schedule(callback) {
  nextFrame = callback
  if (visible && frameId === undefined)
    frameId = requestAnimationFrame((time) => {
      frameId = undefined
      nextFrame = undefined
      callback(time)
    })
}

let resized
const changes = new Map()

function present(key, value) {
  if (!changes.size)
    queueMicrotask(() => {
      self.postMessage({ type: 'display', changes: [...changes] })
      changes.clear()
    })

  changes.set(key, value)
}

function resizeStage({ width, height }, preserveZoom = false) {
  if (width === stage.clientWidth && height === stage.clientHeight) return

  Object.assign(stage, { clientWidth: width, clientHeight: height })
  resized?.({ preserveZoom })
}

self.addEventListener('message', async ({ data }) => {
  switch (data.type) {
    case 'init':
      try {
        Object.assign(stage, {
          clientWidth: data.width,
          clientHeight: data.height,
        })
        self.fonts.add(
          new FontFace('DM Mono', `url("${monoFont}")`, { weight: '500' }),
        )
        configure({
          canvas: data.canvas,
          locale: data.locale,
          input,
          stage,
          keys,
          colors: data.colors,
          reduced: data.reduced,
          dpr: data.dpr,
          fonts: self.fonts,
          textureCanvas: () => new OffscreenCanvas(1, 1),
          frame: schedule,
          onResize: (callback) => {
            resized = callback
          },
          present,
        })
        await import('./vendor/yard/index')
        self.postMessage({ type: 'ready' })
      } catch (error) {
        self.postMessage({ type: 'error', message: error.message })
      }

      break
    case 'locale':
      // Translated captions can wrap. Apply their layout before the observer's
      // matching resize arrives, while retaining the reader's camera zoom.
      resizeStage(data, true)
      platform.command('locale', data.locale)
      break
    case 'resize':
      resizeStage(data)
      break
    case 'visibility':
      visible = data.visible
      if (!visible && frameId !== undefined) {
        cancelAnimationFrame(frameId)
        frameId = undefined
      } else if (visible && nextFrame) schedule(nextFrame)

      break
    case 'command':
      platform.command(data.key, data.value)
      break
    case 'input': {
      const { type, ...fields } = data.event

      const dispatch = (target) =>
        target.dispatchEvent(
          Object.assign(new Event(type, { cancelable: true }), fields),
        )

      if (!type.startsWith('key')) dispatch(input)

      dispatch(keys)
      break
    }
  }
})
