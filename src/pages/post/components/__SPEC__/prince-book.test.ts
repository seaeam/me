// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import PrinceBook from '../prince-book/index.vue'

it('在同一个视口延续页头，无 WebGL 也能顺序读到全文', () => {
  const page = mount(PrinceBook, {
    props: { locale: 'zh' },
    slots: { default: '<h1>日出</h1>', text: '<p>沙漠</p>' },
  })

  expect(page.get('.folio-screen').text()).toContain('日出')
  expect(page.get('canvas.folio-book').attributes('aria-hidden')).toBe('true')
  expect(page.get('.folio-text').text()).toBe('沙漠')
  page.unmount()
})

it('直接复用文章标题槽和页头的两种配色，降级正文不重复', () => {
  const page = mount(PrinceBook, {
    props: { locale: 'en' },
    slots: { default: '<h1>Le Petit Prince</h1>', text: '<p>Wheat</p>' },
  })

  expect(page.get('.prince-opening h1').text()).toBe('Le Petit Prince')
  expect(page.findAll('.prince-art [data-palette]')).toHaveLength(2)
  expect(page.findAll('.folio-text p')).toHaveLength(1)
  page.unmount()
})

it('桌面端点开全文时显示章节插图，返回动画时释放插图', async () => {
  vi.doMock('../prince-book/controller', () => ({
    mountBook(
      _book: unknown,
      _film: unknown,
      _dark: boolean,
      ready: () => void,
    ) {
      ready()

      return { dispose: vi.fn(), resize: vi.fn(), paint: vi.fn() }
    },
  }))

  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('WebGL2RenderingContext', class {})
  vi.stubGlobal('IntersectionObserver', Observer)
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))

  const page = mount(PrinceBook, {
    props: { locale: 'zh' },
    slots: { text: '<h2>I</h2><p>甲</p><p>乙</p><p>丙</p>' },
  })

  try {
    await vi.waitFor(() => expect(page.classes()).toContain('animated'))
    await vi.waitFor(() => expect(page.find('.folio-mode').exists()).toBe(true))

    const button = page.get('.folio-mode')

    expect(button.text()).toBe('阅读全文')
    expect(page.find('.folio-picture').exists()).toBe(false)
    await button.trigger('click')
    expect(page.classes()).not.toContain('animated')
    expect(page.get('.folio-text').text()).toBe('I甲乙丙')
    expect(button.text()).toBe('观看动画')
    await vi.waitFor(() =>
      expect(page.findAll('.folio-picture')).toHaveLength(1),
    )
    expect(page.get('.folio-picture').attributes('aria-label')).toContain(
      '第一号画',
    )
    await button.trigger('click')
    expect(page.classes()).toContain('animated')
    expect(page.find('.folio-picture').exists()).toBe(false)
    await button.trigger('click')
    await vi.waitFor(() =>
      expect(page.findAll('.folio-picture')).toHaveLength(1),
    )
  } finally {
    page.unmount()
    vi.doUnmock('../prince-book/controller')
    vi.unstubAllGlobals()
  }
})

function readingScreen(layout: 'phone' | 'landscape' | 'reduced' | 'fallback') {
  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal(
    'WebGL2RenderingContext',
    layout === 'fallback' ? undefined : class {},
  )
  vi.stubGlobal('IntersectionObserver', Observer)
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches:
      (layout === 'landscape' &&
        query.includes('pointer: coarse') &&
        query.includes('max-height')) ||
      (layout === 'phone' && query.includes('max-width')) ||
      (layout === 'reduced' && query.includes('prefers-reduced-motion')),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))

  return mount(PrinceBook, {
    props: { locale: 'zh' },
    slots: { text: '<h2>I</h2><p>甲</p><p>乙</p><p>丙</p>' },
  })
}

it.each(['reduced', 'fallback'] as const)(
  '宽屏直接进入阅读模式时也有章节插图（%s）',
  async (mode) => {
    const page = readingScreen(mode)

    try {
      expect(page.classes()).not.toContain('animated')
      await vi.waitFor(() =>
        expect(page.findAll('.folio-picture')).toHaveLength(1),
      )
    } finally {
      page.unmount()
      vi.unstubAllGlobals()
    }
  },
)

it.each(['竖屏', '横屏'])(
  '手机%s只读全文，不加载翻书引擎，也没有切回滚动叙事的入口',
  async (orientation) => {
    const load = vi.fn()

    vi.doMock('../prince-book/controller', () => {
      load()

      return { mountBook: vi.fn() }
    })

    const page = readingScreen(orientation === '横屏' ? 'landscape' : 'phone')

    try {
      await page.vm.$nextTick()
      expect(page.classes()).not.toContain('animated')
      expect(
        page
          .find('.folio-book, .folio-film, .folio-mode, .folio-caption')
          .exists(),
      ).toBe(false)
      expect(page.get('.folio-text').text()).toBe('I甲乙丙')
      await vi.waitFor(() =>
        expect(page.findAll('.folio-picture')).toHaveLength(1),
      )

      expect(page.find('select').exists()).toBe(false)
      expect(page.get('.folio-screen').element.nextElementSibling).toBe(
        page.get('.folio-text').element,
      )
      expect(load).not.toHaveBeenCalled()
    } finally {
      page.unmount()
      vi.doUnmock('../prince-book/controller')
      vi.unstubAllGlobals()
    }
  },
)

it.each(['phone', 'reduced'] as const)(
  '插图加载失败时保留全文，能单独重试插图（%s）',
  async (mode) => {
    vi.doMock('../prince-book/reader', () => {
      throw new Error('offline')
    })

    const page = readingScreen(mode)

    try {
      await vi.waitFor(() =>
        expect(page.get('[role="status"]').text()).toContain('插图加载失败'),
      )
      expect(page.get('.folio-text').text()).toBe('I甲乙丙')
      vi.doUnmock('../prince-book/reader')
      await page.get('[role="status"] button').trigger('click')
      await vi.waitFor(() =>
        expect(page.findAll('.folio-picture')).toHaveLength(1),
      )
      expect(page.find('[role="status"]').exists()).toBe(false)
    } finally {
      page.unmount()
      vi.doUnmock('../prince-book/reader')
      vi.unstubAllGlobals()
    }
  },
)

it('只在阅读正文中为原句加笔触，页头和动画字幕保持原样', () => {
  const page = mount(PrinceBook, {
    props: { locale: 'zh' },
    slots: {
      default: '<p>“原始森林”</p>',
      text: '<div class="prose"><h2>I</h2><p>“原始森林”</p></div>',
    },
  })

  expect(
    page.get('.folio-text .folio-speech [data-brush="leaves"]').text(),
  ).toBe('原始森林')
  expect(page.find('.folio-screen .folio-speech').exists()).toBe(false)
  page.unmount()
})
