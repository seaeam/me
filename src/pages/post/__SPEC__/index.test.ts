// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Article } from '@/features/posts'
import { createBlogI18n } from '@/features/posts/i18n'
import PostPage from '../index.vue'

const post = {
  title: '一份笔记',
  date: '2026-06-01T21:00:00.000Z',
  slug: 'notes',
  source: 'posts/notes.md',
  sections: [{ html: '<p>笔记正文</p>' }],
}

function render(post: Article, initialPath = '/') {
  const history = createMemoryHistory()

  history.push(initialPath)

  const router = createRouter({
    history,
    routes: [{ path: '/:path(.*)*', component: PostPage }],
  })

  const page = mount(PostPage, {
    props: { post },
    global: { plugins: [router, createBlogI18n()] },
  })

  return { page, router }
}

it('详情页展示传入文章的标题、发布日期和编译好的正文', () => {
  const { page } = render(post)

  expect(page.get('h1').text()).toBe(post.title)
  expect(page.get('time').text()).toContain('6月1日')
  expect(page.get('time').attributes('datetime')).toBe(post.date)
  expect(page.get('p').text()).toBe('笔记正文')
})

it('在发布日期旁显示文章提供的阅读时长', () => {
  const { page } = render({ ...post, duration: '8 分钟' })

  expect(page.get('time').element.parentElement?.textContent).toContain(
    '· 8 分钟',
  )
})

it('正文保留图解在段落间的阅读顺序', () => {
  const { page } = render({
    ...post,
    sections: [
      { html: '<p>先看布局</p>' },
      { figure: 'templates' },
      { html: '<p>继续阅读</p>' },
    ],
  })

  const elements = page.findAll('.markdown-section p, figure')

  expect(elements.map((item) => item.element.tagName)).toEqual([
    'P',
    'FIGURE',
    'P',
  ])
})

it('触屏点击五幅图的按钮时隐藏系统高亮，图注和正文仍可选取', () => {
  const { page } = render({
    ...post,
    sections: [
      ...post.sections,
      { figure: 'templates' },
      { figure: 'architecture' },
      { figure: 'page-slices' },
      { figure: 'runtime' },
      { figure: 'pipeline' },
    ],
  })

  const style = document.createElement('style')

  // jsdom 会丢弃触屏专用属性，用自定义属性读取同一条规则的级联结果。
  style.textContent = readFileSync(
    resolve(import.meta.dirname, '../components/figure-surface.css'),
    'utf8',
  ).replaceAll('-webkit-tap-highlight-color:', '--tap-highlight:')
  document.head.append(style)
  document.body.append(page.element)

  try {
    for (const figure of page.findAll('figure')) {
      expect(figure.find('button').exists()).toBe(true)

      for (const button of figure.findAll('button')) {
        const css = getComputedStyle(button.element)

        expect(css.getPropertyValue('--tap-highlight').trim()).toBe(
          'transparent',
        )
        expect(css.userSelect).toBe('none')
      }
    }

    for (const text of page.findAll('figcaption, .markdown-section p')) {
      expect(getComputedStyle(text.element).userSelect).not.toBe('none')
    }
  } finally {
    page.unmount()
    style.remove()
  }
})

it.each([
  [
    'zh',
    '两路输入，一份分页结果',
    '资源与分页的状态流转',
    '三页简历的分栏断点',
  ],
  [
    'en',
    'Two inputs, one pagination plan',
    'Resource and pagination states',
    'Column breaks in a three-page résumé',
  ],
] as const)(
  '%s 正文展示本语言的引擎架构、状态图和分页区间',
  (locale, ...titles) => {
    const { page } = render({
      ...post,
      locale,
      sections: [
        { figure: 'architecture' },
        { figure: 'runtime' },
        { figure: 'page-slices' },
      ],
    })

    const diagrams = page.findAll('figure')

    expect(diagrams.map((item) => item.get('figcaption').text())).toEqual(
      titles,
    )
    expect(diagrams[0].text()).toContain('DeclarativeRenderer')
    expect(diagrams[1].text()).toContain('measuring')
    expect(diagrams[2].text()).toContain('186–241')
  },
)

it('有章节时可以展开目录，选择章节后收起目录', async () => {
  const postWithHeadings = {
    ...post,
    headings: [{ id: 'setup', text: '安装', level: 2 }],
    sections: [{ html: '<h2 id="setup">安装</h2>' }],
  }

  const { page } = render(postWithHeadings)
  const contents = page.get('nav[aria-label="文章目录"]')
  const button = contents.get('button')

  expect(button.attributes('aria-expanded')).toBe('false')
  await button.trigger('click')

  expect(button.attributes('aria-expanded')).toBe('true')

  const link = contents.get('a[href="#setup"]')

  expect(link.text()).toBe(page.get('h2#setup').text())
  await link.trigger('click')

  expect(button.attributes('aria-expanded')).toBe('false')
})

it('正文标题锚点平滑定位，并且不会为每次跳转增加历史记录', async () => {
  const { page } = render({
    ...post,
    sections: [
      {
        html: '<h2 id="安装"><a class="header-anchor" href="#安装">#</a>安装</h2>',
      },
    ],
  })

  const heading = page.get('h2')
  const scroll = vi.fn()

  heading.element.scrollIntoView = scroll
  vi.stubGlobal('matchMedia', () => ({ matches: false }))

  const previousURL = location.href
  const entries = history.length

  document.body.append(page.element)

  try {
    await heading.get('a').trigger('click')

    expect(scroll).toHaveBeenCalledWith({ behavior: 'smooth' })
    expect(decodeURIComponent(location.hash)).toBe('#安装')
    expect(history.length).toBe(entries)
  } finally {
    vi.unstubAllGlobals()
    history.replaceState(history.state, '', previousURL)
    page.unmount()
  }
})

it('译文入口仅在提供译文路径时显示，并打开配对的文章', async () => {
  const { page, router } = render(post)

  expect(page.find('a[hreflang]').exists()).toBe(false)
  await page.setProps({ translationPath: '/en/posts/notes' })

  expect(page.find('details').exists()).toBe(false)

  const language = page.get('a[hreflang="en"]')

  expect(language.text()).toBe('English')
  expect(language.get('.i-ri-translate-2').attributes('aria-hidden')).toBe(
    'true',
  )
  await language.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/en/posts/notes')
})

it('文章日期旁的译文链接下方没有横线', async () => {
  const { page } = render(post)
  const style = document.createElement('style')

  style.textContent = readFileSync(
    resolve(import.meta.dirname, '../article.css'),
    'utf8',
  )
  document.head.append(style)
  document.body.append(page.element)

  try {
    await page.setProps({ translationPath: '/en/posts/notes' })

    const label = page.get('a[hreflang] span').element

    expect(parseFloat(getComputedStyle(label).borderBottomWidth) || 0).toBe(0)
  } finally {
    page.unmount()
    style.remove()
  }
})

it('直接访问带中文片段的文章链接时，首屏定位到指定章节', async () => {
  const { page, router } = render(
    {
      ...post,
      headings: [{ id: '安装', text: '安装', level: 2 }],
      sections: [{ html: '<h2 id="安装">安装</h2>' }],
    },
    '/posts/notes#' + encodeURIComponent('安装'),
  )

  const scroll = vi.fn()

  page.get('h2').element.scrollIntoView = scroll
  document.body.append(page.element)

  try {
    await router.isReady()
    await vi.waitFor(() =>
      expect(scroll).toHaveBeenCalledWith({ behavior: 'instant' }),
    )
  } finally {
    page.unmount()
  }
})

it('在正文中移动鼠标时预览侧栏目录，离开后收起', async () => {
  const { page } = render({
    ...post,
    headings: [{ id: 'setup', text: '安装', level: 2 }],
  })

  const body = page.get('.post-body')
  const toggle = page.get('nav button')

  await body.trigger('pointerenter', { pointerType: 'mouse' })
  expect(toggle.attributes('aria-expanded')).toBe('true')
  await body.trigger('pointerleave', { pointerType: 'mouse' })
  expect(toggle.attributes('aria-expanded')).toBe('false')
})

it.each([
  ['zh', '返回文章列表', '/posts'],
  ['en', 'Back to posts', '/en/posts'],
] as const)(
  '%s 文章末尾的返回入口打开对应语言的列表',
  async (locale, label, path) => {
    const { page, router } = render({ ...post, locale })
    const back = page.get('footer a')

    expect(back.attributes('aria-label')).toBe(label)
    await back.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe(path)
  },
)
