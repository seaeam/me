import type { OrthographicCamera } from 'three'

// The camera never rotates. A translation of an orthographic image is exact
// for stationary geometry, including objects at different elevations.
export function touchPan(
  canvas: HTMLCanvasElement,
  land: HTMLCanvasElement,
  camera: OrthographicCamera,
) {
  const scale = 1.5
  let active = false

  let frame: {
    x: number
    y: number
    time: number
    zoom: number
    width: number
    height: number
  } | null = null

  return {
    get active() {
      return active
    },
    start() {
      active = true
    },
    end() {
      active = false
      frame = null
    },
    render(now: number, x: number, y: number, draw: (scale: number) => void) {
      if (!active) {
        if (canvas.style.transform) {
          canvas.style.transform = ''
          land.style.transform = ''
        }

        draw(1)

        return
      }

      const { left, right, top, bottom, zoom } = camera
      const width = right - left
      const height = top - bottom
      let dx = frame ? x - frame.x : 0
      let dy = frame ? y - frame.y : 0

      if (
        !frame ||
        frame.zoom !== zoom ||
        frame.width !== width ||
        frame.height !== height ||
        Math.abs(dx) >= (width * (scale - 1)) / 2 ||
        Math.abs(dy) >= (height * (scale - 1)) / 2 ||
        now - frame.time >= 250
      ) {
        camera.left = left * scale
        camera.right = right * scale
        camera.top = top * scale
        camera.bottom = bottom * scale
        camera.updateProjectionMatrix()
        try {
          draw(scale)
        } finally {
          Object.assign(camera, { left, right, top, bottom })
          camera.updateProjectionMatrix()
        }

        frame = { x, y, time: now, zoom, width, height }
        dx = dy = 0
      }

      const transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`

      canvas.style.transform = transform
      land.style.transform = transform
    },
  }
}
