// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { mountSunrise } from '../../prince-sunrise/scene'

it('两种配色的笔触只绘制一次，连续改宽、旋转和切换主题复用原图层', () => {
  const post = vi.fn()
  const terminate = vi.fn()
  let deliver: (data: unknown) => void = () => {}

  vi.stubGlobal(
    'Worker',
    class {
      postMessage = post
      terminate = terminate
      set onmessage(fn: (event: { data: unknown }) => void) {
        deliver = (data) => fn({ data })
      }
    },
  )
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      transferToImageBitmap() {}
    },
  )

  const art = document.createElement('div')

  art.innerHTML = ['light', 'dark']
    .map(
      (p) =>
        `<div data-palette="${p}"><canvas data-layer="world"></canvas></div>`,
    )
    .join('')

  const draws = Array.from(art.querySelectorAll('canvas'), (canvas) => {
    const drawImage = vi.fn()

    vi.spyOn(canvas, 'getContext').mockReturnValue({
      drawImage,
    } as unknown as CanvasRenderingContext2D)

    return drawImage
  })

  const layers = ['light', 'dark'].map((palette) => ({
    layer: 'world',
    palette,
    bitmap: { width: 500, height: 600, close: vi.fn() },
  }))

  const stop = mountSunrise(art)

  try {
    expect(post).toHaveBeenCalledOnce()
    art.style.width = '640px'
    window.dispatchEvent(new Event('resize'))
    expect(art.hasAttribute('data-ready')).toBe(false)
    deliver(layers)
    expect(art.hasAttribute('data-ready')).toBe(true)

    for (const width of [599, 390, 320, 844, 1200]) {
      art.style.width = width + 'px'
      window.dispatchEvent(new Event('resize'))
    }

    document.documentElement.dataset.theme = 'dark'
    window.dispatchEvent(new Event('pointermove'))
    window.dispatchEvent(new Event('scroll'))
    expect(post).toHaveBeenCalledOnce()
    for (const [i, { bitmap }] of layers.entries()) {
      expect(draws[i]).toHaveBeenCalledExactlyOnceWith(bitmap, 0, 0)
      expect(bitmap.close).toHaveBeenCalledOnce()
    }
  } finally {
    stop()
    delete document.documentElement.dataset.theme
    vi.unstubAllGlobals()
  }

  expect(terminate).toHaveBeenCalledOnce()
})
