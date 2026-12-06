// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import Campus from '@/components/cqupt-campus/index.vue'

it('只接受同源父窗口的语言切换，并原位保留资料链接和键盘入口', async () => {
  window.history.replaceState({}, '', '/cqupt-campus/?sources&lang=zh')
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )

  const page = mount(Campus, { attachTo: document.body })

  const message = (origin: string) =>
    new MessageEvent('message', {
      origin,
      source: window.parent,
      data: { type: 'campus-locale', locale: 'en' },
    })

  try {
    const canvas = page.get<HTMLCanvasElement>('#view').element

    const links = () =>
      page.findAll('.credits a').map((a) => a.attributes('href'))

    const original = links()

    expect(original.length).toBeGreaterThan(10)
    canvas.focus()
    window.dispatchEvent(message('https://elsewhere.example'))
    await flushPromises()
    expect(document.documentElement.lang).toBe('zh-CN')
    window.dispatchEvent(message(location.origin))
    await flushPromises()
    expect(page.get('h1').text()).toBe('CQUPT')
    expect(page.get('#time').attributes('aria-label')).toBe('Skip six hours')
    expect(page.get('.credits summary').attributes('aria-label')).toBe(
      'Map credits and sources',
    )
    expect(links()).toEqual(original)
    expect(document.activeElement).toBe(canvas)
  } finally {
    page.unmount()
    window.history.replaceState({}, '', '/')
  }
})

it('卸载地图后恢复外层标题和语言，并取消未完成的地图请求', async () => {
  const lang = document.documentElement.lang
  const title = document.title

  vi.stubGlobal('matchMedia', () => new EventTarget())

  const requests: AbortSignal[] = []

  vi.stubGlobal('fetch', (_url: string, options: RequestInit) => {
    if (options.signal) requests.push(options.signal)

    return new Promise<Response>(() => {})
  })
  document.documentElement.lang = 'en-GB'
  document.title = 'Host document'

  const page = mount(Campus)

  try {
    expect(document.title).not.toBe('Host document')
    page.unmount()
    expect(requests).toHaveLength(2)
    expect(requests.every((signal) => signal.aborted)).toBe(true)
    expect(document.documentElement.lang).toBe('en-GB')
    expect(document.title).toBe('Host document')
  } finally {
    document.documentElement.lang = lang
    document.title = title
  }
})

it('切换地图配色后卸载时恢复宿主的主题，保留读者的地图配色偏好', async () => {
  const root = document.documentElement
  const theme = root.dataset.theme
  const stored = localStorage.getItem('factory-yard-theme')

  root.dataset.theme = 'light'
  localStorage.setItem('factory-yard-theme', 'dark')
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal('fetch', () => new Promise<Response>(() => {}))

  const page = mount(Campus, { attachTo: document.body })

  try {
    expect(root.dataset.theme).toBe('dark')
    await page.get('#theme').trigger('click')
    await page.get('#theme').trigger('click')
    page.unmount()
    expect(root.dataset.theme).toBe('light')
    expect(localStorage.getItem('factory-yard-theme')).toBe('dark')
  } finally {
    if (theme === undefined) delete root.dataset.theme
    else root.dataset.theme = theme
    if (stored === null) localStorage.removeItem('factory-yard-theme')
    else localStorage.setItem('factory-yard-theme', stored)
  }
})
