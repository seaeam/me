import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { landmarkKeys } from '../data/landmarks'
import type { CampusFigure } from '../page-types'
import type { SiteItem } from './scene-types'

interface Keys extends Pick<
  CampusFigure,
  | 'home'
  | 'zoomBy'
  | 'togglePause'
  | 'toggleFollow'
  | 'cycleDay'
  | 'skip'
  | 'locate'
> {
  canvas: HTMLCanvasElement
  controls: OrbitControls
  markers: SiteItem[]
  chooseCenter: () => void
  startPan: () => void
  onPan: () => void
  escape: () => void
  cycle: (step: number) => void
}

export function viewKeyboard({
  canvas,
  controls,
  markers,
  chooseCenter,
  startPan,
  onPan,
  escape,
  cycle,
  toggleFollow,
  togglePause,
  cycleDay,
  skip,
  zoomBy,
  home,
  locate,
}: Keys) {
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
    if (e.key === 'Enter' && e.target === canvas) {
      e.preventDefault()
      if (!e.repeat) chooseCenter()

      return
    }
    if (e.key.startsWith('Arrow')) {
      if (e.shiftKey) return

      startPan()

      const step = controls.keyPanSpeed

      const dx =
        e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0

      const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0

      controls.pan(dx, dy)
      e.preventDefault()
      onPan()

      return
    }

    const shortcuts: Partial<Record<string, () => void>> = {
      escape,
      f: toggleFollow,
      ']': () => cycle(1),
      '[': () => cycle(-1),
      ' ': togglePause,
      n: e.shiftKey ? cycleDay : skip,
      '+': () => zoomBy(1.4),
      '=': () => zoomBy(1.4),
      '-': () => zoomBy(1 / 1.4),
      _: () => zoomBy(1 / 1.4),
      0: home,
      home,
    }

    const place = markers.find(
      (m) => landmarkKeys[m.place.name ?? ''] === e.key.toUpperCase(),
    )

    const act =
      shortcuts[e.key.toLowerCase()] ??
      (place ? () => locate(place.place.id, false) : null)

    if (!act) return

    e.preventDefault()
    if (!e.repeat || ['+', '=', '-', '_'].includes(e.key)) act()
  }

  window.addEventListener('keydown', key)

  return () => window.removeEventListener('keydown', key)
}

interface PointerActions {
  moved: () => void
  drag: (touch: boolean) => void
  endDrag: () => void
  pick: (x: number, y: number) => void
  hover: (x: number, y: number) => void
  pointerLeave: () => void
}

export function viewPointer(
  canvas: HTMLCanvasElement,
  { moved, drag, endDrag, pick, hover, pointerLeave }: PointerActions,
) {
  let down: [number, number, number] | null = null

  let dragged = false

  function pointerDown(e: PointerEvent) {
    dragged = false
    if (!e.isPrimary) {
      endDrag()
      down = null
      moved()

      return
    }

    down = [e.clientX, e.clientY, performance.now()]
  }

  function pointerUp(e: PointerEvent) {
    endDrag()
    if (
      !down ||
      dragged ||
      e.button !== 0 ||
      !e.isPrimary ||
      performance.now() - down[2] > 700 ||
      Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5
    ) {
      down = null

      return
    }

    down = null

    pick(e.clientX, e.clientY)
  }

  function pointerMove(e: PointerEvent) {
    if (
      !dragged &&
      down &&
      Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 6
    ) {
      dragged = true
      drag(e.pointerType === 'touch')
    }
    if (e.pointerType === 'touch' || e.buttons) return

    hover(e.clientX, e.clientY)
  }

  const cancelPointer = () => {
    endDrag()
    down = null
  }

  canvas.addEventListener('wheel', moved, { passive: true })
  canvas.addEventListener('pointermove', pointerMove)
  canvas.addEventListener('pointerleave', pointerLeave)
  canvas.addEventListener('pointerdown', pointerDown)
  canvas.addEventListener('pointerup', pointerUp)
  canvas.addEventListener('pointercancel', cancelPointer)

  return () => {
    canvas.removeEventListener('wheel', moved)
    canvas.removeEventListener('pointermove', pointerMove)
    canvas.removeEventListener('pointerleave', pointerLeave)
    canvas.removeEventListener('pointerdown', pointerDown)
    canvas.removeEventListener('pointerup', pointerUp)
    canvas.removeEventListener('pointercancel', cancelPointer)
  }
}
