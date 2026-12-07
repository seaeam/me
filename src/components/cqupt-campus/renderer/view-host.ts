import {
  palette,
  present,
} from '@/pages/post/components/factory-yard/presentation'
import { touchPan } from './touch-pan'
import type { OrthographicCamera } from 'three'

export interface CampusKey {
  key: string
  shiftKey: boolean
  repeat: boolean
  focused: boolean
}

type KeyListener = (key: CampusKey) => boolean
type Size = { width: number; height: number }

export interface ViewHost {
  viewport: HTMLElement
  reduced: { matches: boolean }
  ratio(): number
  palette: typeof palette
  present: typeof present
  space(): Size
  keys(listener: KeyListener): () => void
  observe(
    resize: () => void,
    card: () => void,
    visibility: (visible: boolean) => void,
  ): () => void
  pan?(camera: OrthographicCamera): ReturnType<typeof touchPan>
  touch: boolean
}

export function listenKeys(canvas: HTMLCanvasElement, listener: KeyListener) {
  function key(e: KeyboardEvent) {
    const target = e.target instanceof Element ? e.target : undefined

    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      target?.closest('select, input, textarea, details') ||
      ([' ', 'Enter'].includes(e.key) && target?.closest('button'))
    )
      return

    if (
      listener({
        key: e.key,
        shiftKey: e.shiftKey,
        repeat: e.repeat,
        focused: e.target === canvas,
      })
    )
      e.preventDefault()
  }

  window.addEventListener('keydown', key)

  return () => window.removeEventListener('keydown', key)
}

export function availableSpace(viewport: HTMLElement) {
  const { width, height, left, top } = viewport.getBoundingClientRect()

  const card = viewport.parentElement
    ?.querySelector('#card:not([hidden])')
    ?.getBoundingClientRect()

  if (!card?.width || !card.height) return { width, height }
  if (card.top - top > card.left - left)
    return { width, height: Math.max(1, card.top - top - 8) }

  return { width: Math.max(1, card.left - left - 8), height }
}

export function observeViewport(
  viewport: HTMLElement,
  resize: () => void,
  cardChanged: () => void,
  visibility: (visible: boolean) => void,
) {
  const layout = new ResizeObserver(resize)
  const panel = new ResizeObserver(cardChanged)
  const card = viewport.parentElement?.querySelector('#card')
  let inView = true
  const changed = () => visibility(inView && !document.hidden)

  const intersection = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    changed()
  })

  layout.observe(viewport)
  if (card) panel.observe(card)

  intersection.observe(viewport)
  document.addEventListener('visibilitychange', changed)
  changed()

  return () => {
    layout.disconnect()
    panel.disconnect()
    intersection.disconnect()
    document.removeEventListener('visibilitychange', changed)
  }
}

export function documentView(
  canvas: HTMLCanvasElement,
  land: HTMLCanvasElement,
): ViewHost {
  const viewport = canvas.closest<HTMLElement>('.campus-viewport') ?? canvas

  return {
    viewport,
    reduced: matchMedia('(prefers-reduced-motion: reduce)'),
    ratio: () => window.devicePixelRatio || 1,
    palette,
    present,
    space: () => availableSpace(viewport),
    keys: (listener) => listenKeys(canvas, listener),
    observe: (resize, card, visibility) =>
      observeViewport(viewport, resize, card, visibility),
    pan: (camera) => touchPan(canvas, land, camera),
    touch:
      navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches,
  }
}
