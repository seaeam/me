import {
  configure,
  platform,
} from '@/pages/post/components/factory-yard/platform'
import canopy from '../data/cover.txt?raw'
import monoFont from '@/assets/fonts/dm-mono-latin-500.woff2?url'
import type { CampusFigure, CampusPlace, Locale } from '../page-types'
import type { CampusKey, ViewHost } from './view-host'

// This module is bundled exclusively as a dedicated worker.
declare const self: EventTarget & {
  fonts: FontFaceSet
  postMessage(value: unknown): void
  addEventListener(type: 'message', listener: (e: MessageEvent) => void): void
}

let layout = { width: 0, height: 0, dpr: 1, space: { width: 0, height: 0 } }
let colors: Record<string, string> = {}
let locale: Locale = 'zh'
let visible = true
let resized: (() => void) | undefined
let cardChanged: (() => void) | undefined
let visibility: ((visible: boolean) => void) | undefined
let keyDown: ((key: CampusKey) => boolean) | undefined
let figure: CampusFigure | undefined

// OrbitControls binds the active pointer to the viewport's owner document.
const root = new EventTarget()

const input = Object.assign(new EventTarget(), {
  style: {},
  ownerDocument: root,
  getRootNode: () => root,
  setPointerCapture() {},
  releasePointerCapture() {},
  getBoundingClientRect: () => ({
    left: 0,
    top: 0,
    width: layout.width,
    height: layout.height,
  }),
})

Object.defineProperties(input, {
  clientWidth: { get: () => layout.width },
  clientHeight: { get: () => layout.height },
})

const changes = new Map<string, unknown>()

function present(key: string, value: unknown) {
  if (!changes.size)
    queueMicrotask(() => {
      self.postMessage({ type: 'display', changes: [...changes] })
      changes.clear()
    })

  changes.set(key, value)
}

function selectedPlace(place: CampusPlace | null) {
  if (!place?.mobile) return place

  // The model also owns route samplers and animation functions. The detail
  // panel only needs this traveller's identity and public service information.
  const {
    id,
    kind,
    name,
    english,
    mobile,
    stations,
    fullLine,
    lineNumber,
    matchSide,
  } = place

  return {
    id,
    kind,
    name,
    english,
    mobile,
    stations,
    fullLine,
    lineNumber,
    matchSide,
  }
}

self.addEventListener('message', async ({ data }) => {
  try {
    switch (data.type) {
      case 'init': {
        layout = data.layout
        colors = data.colors
        locale = data.locale
        visible = data.visible

        const { sceneData } = await import('./scene-data')
        const scene = sceneData(data.source)

        if (!scene) {
          self.postMessage({ type: 'empty' })

          return
        }

        self.postMessage({ type: 'index', index: scene.index })

        const host: ViewHost = {
          viewport: input as unknown as HTMLElement,
          reduced: { matches: data.reduced },
          touch: false,
          ratio: () => layout.dpr,
          palette: () => colors,
          present: (key, value) => platform.update(key, value),
          space: () => layout.space,
          keys(listener) {
            keyDown = listener

            return () => {
              keyDown = undefined
            }
          },
          observe(resize, card, changed) {
            resized = resize
            cardChanged = card
            visibility = changed
            changed(visible)

            return () => {
              resized = cardChanged = visibility = undefined
            }
          },
        }

        const font = new FontFace('DM Mono', `url("${monoFont}")`, {
          weight: '500',
        })

        self.fonts.add(font)
        await font.load().catch(() => {})
        configure({
          canvas: data.canvas,
          stage: input,
          colors,
          locale,
          reduced: data.reduced,
          textureCanvas: () => new OffscreenCanvas(1, 1),
          present,
        })

        const { mountCampus } = await import('./view')

        figure = mountCampus(
          data.canvas,
          data.land,
          scene.model,
          canopy.trim().split('\n'),
          {
            actors: scene.actors,
            language: () => locale,
            host,
            onState: (value) => self.postMessage({ type: 'state', value }),
            onSelect: (p) =>
              self.postMessage({ type: 'select', value: selectedPlace(p) }),
            onStopPositions: (value) =>
              self.postMessage({ type: 'pins', value }),
            onCloseStops: () => self.postMessage({ type: 'closeStops' }),
          },
        )
        self.postMessage({ type: 'ready' })
        break
      }
      case 'layout':
        layout = data.layout
        resized?.()
        cardChanged?.()
        break
      case 'visibility':
        visible = data.visible
        visibility?.(visible)
        break
      case 'key':
        keyDown?.(data.key)
        break
      case 'input': {
        const { type, ...fields } = data.event

        for (const target of [input, root])
          target.dispatchEvent(
            Object.assign(new Event(type, { cancelable: true }), fields),
          )

        break
      }
      case 'palette':
        colors = data.colors
        figure?.updateInk()
        break
      case 'command':
        if (data.name === 'setLocale') locale = data.args[0]
        if (figure)
          Reflect.apply(Reflect.get(figure, data.name), figure, data.args)

        break
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    })
  }
})
