import type { OrthographicCamera } from 'three'

// Stationary geometry in an orthographic view moves by the same pixel offset
// at every elevation. Keep a strip outside the viewport at the drawing DPR.
export function touchPan(
  canvas: HTMLCanvasElement,
  land: HTMLCanvasElement,
  camera: OrthographicCamera,
) {
  let active = false
  let margin = 0
  let ratio = 1
  let frame: { x: number; y: number; time: number; zoom: number } | undefined

  function shift(x: number, y: number) {
    if (!active || !frame) return

    const offset = (delta: number) =>
      Math.round(Math.max(-margin, Math.min(margin, delta)) * ratio) / ratio

    const dx = offset(x - frame.x)
    const dy = offset(y - frame.y)
    const transform = `translate3d(${dx}px, ${dy}px, 0)`

    canvas.style.transform = land.style.transform = transform
  }

  return {
    get active() {
      return active
    },
    resize(width: number, height: number, dpr: number, padding: number) {
      frame = undefined
      margin = padding
      ratio = dpr

      for (const surface of [canvas, land]) {
        surface.style.width = padding ? width + 2 * padding + 'px' : ''
        surface.style.height = padding ? height + 2 * padding + 'px' : ''
        surface.style.left = surface.style.top = padding ? -padding + 'px' : ''
      }
    },
    start() {
      active = true
    },
    end() {
      active = false
    },
    shift,
    reusable(now: number, x: number, y: number) {
      return (
        active &&
        frame !== undefined &&
        frame.zoom === camera.zoom &&
        Math.abs(x - frame.x) < margin &&
        Math.abs(y - frame.y) < margin &&
        now - frame.time < 250
      )
    },
    render(now: number, x: number, y: number, draw: () => void) {
      const { left, right, top, bottom } = camera

      if (margin) {
        Object.assign(camera, {
          left: left - margin,
          right: right + margin,
          top: top + margin,
          bottom: bottom - margin,
        })
        camera.updateProjectionMatrix()
      }

      try {
        draw()
      } finally {
        if (margin) {
          Object.assign(camera, { left, right, top, bottom })
          camera.updateProjectionMatrix()
        }
      }

      frame = { x, y, time: now, zoom: camera.zoom }
      canvas.style.transform = land.style.transform = ''
    },
  }
}
