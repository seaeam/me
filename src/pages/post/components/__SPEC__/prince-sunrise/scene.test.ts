// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { mountSunrise } from '../../prince-sunrise/scene'

it('两种配色的笔触只绘制一次，连续改宽、旋转和切换主题复用原图层', async () => {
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
  vi.stubGlobal('matchMedia', () =>
    Object.assign(new EventTarget(), { matches: false }),
  )

  const art = document.createElement('div')

  art.innerHTML = ['light', 'dark']
    .map(
      (p) =>
        `<div data-palette="${p}"><canvas data-layer="world"></canvas></div>`,
    )
    .join('')

  const canvases = Array.from(art.querySelectorAll('canvas'))

  const sheets = canvases.map((canvas, index) => {
    const sheet = { width: 300, height: 150 }

    Object.assign(canvas, { transferControlToOffscreen: () => sheet })

    return {
      layer: 'world',
      palette: index === 0 ? 'light' : 'dark',
      canvas: sheet,
    }
  })

  const stop = mountSunrise(art)

  try {
    expect(post).toHaveBeenCalledOnce()
    art.style.width = '640px'
    window.dispatchEvent(new Event('resize'))
    expect(art.hasAttribute('data-ready')).toBe(false)
    deliver('sky')
    expect(art.hasAttribute('data-sky-ready')).toBe(true)
    expect(art.hasAttribute('data-ready')).toBe(false)
    expect(terminate).not.toHaveBeenCalled()
    deliver('landscape')
    expect(art.hasAttribute('data-landscape-ready')).toBe(true)
    deliver('rings')
    expect(art.hasAttribute('data-ready')).toBe(true)

    for (const width of [599, 390, 320, 844, 1200]) {
      art.style.width = width + 'px'
      window.dispatchEvent(new Event('resize'))
    }

    expect(post).toHaveBeenLastCalledWith({ palette: 'light' })
    art.style.setProperty('--night-opacity', '1')
    document.documentElement.dataset.theme = 'dark'
    await Promise.resolve()
    expect(post).toHaveBeenLastCalledWith({ palette: 'dark' })
    window.dispatchEvent(new Event('pointermove'))
    window.dispatchEvent(new Event('scroll'))
    expect(
      post.mock.calls.filter(([message]) => 'sheets' in message),
    ).toHaveLength(1)
    expect(post).toHaveBeenCalledWith(
      { ratio: 1.5, sheets },
      sheets.map((sheet) => sheet.canvas),
    )
  } finally {
    stop()
    delete document.documentElement.dataset.theme
    vi.unstubAllGlobals()
  }

  expect(terminate).toHaveBeenCalledOnce()
})

it('浏览器拒绝传递画布后，在可用的本地画布上继续绘制', async () => {
  const paint = await import('../../prince-sunrise/paint')
  const art = document.createElement('div')

  art.innerHTML =
    '<div data-palette="light"><canvas data-layer="world"></canvas></div>'

  const original = art.querySelector('canvas')!

  Object.assign(original, { transferControlToOffscreen: vi.fn() })
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {
        throw new Error('Canvas transfer unavailable')
      }
      terminate() {}
    },
  )

  const render = vi
    .spyOn(paint, 'paintSunrise')
    .mockImplementation(async (_, canvasFor, present) => {
      const canvas = canvasFor('world', 'light')

      expect(canvas).toBe(art.querySelector('canvas'))
      expect(canvas).not.toBe(original)
      present('rings')
    })

  const stop = mountSunrise(art)

  try {
    await vi.waitFor(() => expect(art.hasAttribute('data-ready')).toBe(true))
    expect(render).toHaveBeenCalledOnce()
  } finally {
    stop()
  }
})
