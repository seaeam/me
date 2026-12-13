// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import MarkdownIt from 'markdown-it'
import { afterEach, expect, it, vi } from 'vitest'
import { illustrate } from '../../prince-book/reader'

const paint = vi.hoisted(() => vi.fn())

vi.mock('../../prince-book/illustrator', () => ({ paint }))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  paint.mockClear()
})

it.each(['zh', 'en'] as const)(
  '%s 版按原文段落插画，每章有图且不改原文，退出后移除',
  (locale) => {
    const html = new MarkdownIt().render(
      readFileSync('content/posts/le-petit-prince/' + locale + '.md', 'utf8')
        .split('---\n')
        .at(-1)!,
    )

    const root = document.createElement('div')

    root.innerHTML = html

    const original = root.innerHTML
    const content = root.textContent

    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))

    const stop = illustrate(root, locale)
    const pages = [...root.querySelectorAll('h2')]
    const drawings = [...root.querySelectorAll('canvas')]

    expect(pages).toHaveLength(27)
    expect(drawings.length).toBeGreaterThan(27)
    expect(new Set(drawings.map((c) => c.dataset.chapter)).size).toBe(27)
    for (const c of drawings) {
      expect(c.getAttribute('aria-label')).toBeTruthy()
      expect(c.previousElementSibling?.tagName).toBe('P')
    }

    expect(drawings[0].previousElementSibling?.textContent).toContain(
      locale === 'zh' ? '第一号作品' : 'Drawing Number One',
    )
    expect(drawings[1].previousElementSibling?.textContent).toContain(
      locale === 'zh' ? '第二号作品' : 'Drawing Number Two',
    )
    expect(root.textContent).toBe(content)
    stop()
    expect(root.innerHTML).toBe(original)
  },
)

function firstDrawing() {
  const media = {
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }

  vi.stubGlobal('matchMedia', () => media)

  let notify!: (
    entries: { target: HTMLCanvasElement; isIntersecting: boolean }[],
  ) => void

  const disconnect = vi.fn()

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof notify) {
        notify = cb
      }
      observe() {}
      disconnect = disconnect
    },
  )

  const root = document.createElement('div')

  root.innerHTML = '<h2>I</h2>' + '<p>正文</p>'.repeat(6)

  const stop = illustrate(root, 'zh')
  const target = root.querySelector('canvas')!

  return { stop, root, target, notify, media, disconnect }
}

it('手机插图入屏立即出画，此后每次屏幕刷新都推进动作', () => {
  vi.useFakeTimers()

  const { stop, target, notify } = firstDrawing()

  try {
    notify([{ target, isIntersecting: true }])
    expect(paint).toHaveBeenCalledOnce()

    for (let i = 0; i < 60; i++) vi.advanceTimersToNextFrame()

    const progress = paint.mock.calls.map((call) => call[2])

    expect(progress).toHaveLength(61)
    for (let i = 1; i < progress.length; i++)
      expect(progress[i]).toBeGreaterThan(progress[i - 1])
  } finally {
    stop()
  }
})

it('插图入屏后约三秒完成主要动作，之后保留细节动画', () => {
  vi.useFakeTimers()

  const { stop, target, notify } = firstDrawing()
  const latest = () => paint.mock.calls.at(-1)!

  try {
    notify([{ target, isIntersecting: true }])
    vi.advanceTimersByTime(1500)
    expect(latest()[2]).toBeCloseTo((0.04 + 0.41) / 2, 1)

    vi.advanceTimersByTime(1600)
    expect(latest()[2]).toBeCloseTo(0.41)

    const time = latest()[3]

    vi.advanceTimersByTime(1000)
    expect(latest()[2]).toBeCloseTo(0.41)
    expect(latest()[3] - time).toBeCloseTo(1.25, 1)
  } finally {
    stop()
  }
})

it('两幅插图同屏时只逐帧更新仍在动的那幅，旋转屏幕后两幅都重绘', () => {
  vi.useFakeTimers()

  const { stop, root, target, notify } = firstDrawing()
  const next = root.querySelectorAll('canvas')[1]

  try {
    notify([{ target, isIntersecting: true }])
    vi.advanceTimersByTime(12100)
    notify([{ target: next, isIntersecting: true }])
    paint.mockClear()
    vi.advanceTimersToNextFrame()
    expect(paint.mock.calls.map(([canvas]) => canvas)).toEqual([next])

    paint.mockClear()
    window.dispatchEvent(new Event('resize'))
    vi.advanceTimersToNextFrame()
    expect(paint.mock.calls.map(([canvas]) => canvas)).toEqual([target, next])
  } finally {
    stop()
  }
})

it('滑动时浏览器工具栏连续改变视口高度也不拖慢动作', () => {
  vi.useFakeTimers()

  const { stop, target, notify } = firstDrawing()

  try {
    notify([{ target, isIntersecting: true }])
    for (let i = 0; i < 40; i++) {
      vi.advanceTimersByTime(25)
      window.dispatchEvent(new Event('resize'))
    }

    vi.advanceTimersByTime(2100)
    expect(paint.mock.calls.at(-1)![2]).toBeCloseTo(0.41)
  } finally {
    stop()
  }
})

it('只为可见插图绘制，离开后释放画布，减少动态效果时直接呈现终态', async () => {
  const { stop, root, target, notify, media, disconnect } = firstDrawing()

  expect(paint).not.toHaveBeenCalled()
  notify([{ target, isIntersecting: true }])
  await vi.waitFor(() => expect(paint.mock.calls.length).toBeGreaterThan(1))
  expect(paint.mock.calls[1][2]).toBeGreaterThan(paint.mock.calls[0][2])
  target.width = 700
  notify([{ target, isIntersecting: false }])
  expect(target.width).toBe(0)
  paint.mockClear()
  media.matches = true
  notify([{ target, isIntersecting: true }])
  await vi.waitFor(() => expect(paint).toHaveBeenCalledOnce())
  expect(paint.mock.calls[0][2]).toBe(0.41)
  stop()
  expect(disconnect).toHaveBeenCalled()
  expect(root.querySelector('canvas')).toBeNull()
})
