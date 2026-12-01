// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Article } from '@/features/posts'
import { createBlogI18n } from '@/features/posts/i18n'
import { restoreBlogLocale } from '@/features/posts/language-preference'
import PostPage from '../index.vue'

const post = {
  title: '一份笔记',
  date: '2026-06-01T21:00:00.000Z',
  slug: 'notes',
  source: 'posts/notes/zh.md',
  sections: [{ html: '<p>笔记正文</p>' }],
}

beforeEach(() => {
  localStorage.clear()
  restoreBlogLocale()
})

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

it.each([
  ['zh', '项目介绍', '表单文档', '会话频道'],
  ['en', 'Project description', 'Form document', 'Session channel'],
] as const)(
  '%s 架构图将加粗发往 Yjs，并将 HTML 镜像写回表单',
  async (locale, editorTitle, formTitle, channelTitle) => {
    const { page } = render({
      ...post,
      locale,
      sections: [{ figure: 'collaboration-architecture' }],
    })

    const figure = page.get('figure')

    const editor = figure
      .findAll('button')
      .find((button) => button.text().includes(editorTitle))

    expect(editor).toBeDefined()

    const overview = figure.get('[aria-live]').text()

    await editor!.trigger('pointerenter', { pointerType: 'touch' })
    expect(figure.get('[aria-live]').text()).toBe(overview)
    await editor!.trigger('click')

    const links = figure
      .findAll('g[data-highlighted="true"] title')
      .map((edge) => edge.text())

    expect(links).toEqual([
      editorTitle + ' → ' + formTitle + ' · HTML · 300 ms',
      editorTitle + ' → Y.Doc',
    ])
    expect(figure.text()).toContain(channelTitle)
    expect(figure.text()).toContain('automerge-sync')
    expect(figure.text()).toContain('yjs-update')
    expect(figure.text()).toContain(
      locale === 'zh' ? '门店排班系统试点版' : 'Store Roster Pilot',
    )
    expect(figure.get('[aria-live]').text()).toContain('getHTML()')
    await editor!.trigger('click')
    expect(figure.get('[aria-live]').text()).toBe(overview)
  },
)

it('两位编辑者各改项目名的一端，交换修改后两端收敛', async () => {
  const { page } = render({
    ...post,
    sections: [{ figure: 'concurrent-names' }],
  })

  const figure = page.get('figure')
  const values = () => figure.findAll('output').map((item) => item.text())

  const press = (name: string) =>
    figure.get(`button[aria-label="${name}"]`).trigger('click')

  expect(values()).toEqual(['排班系统', '排班系统'])
  await press('在末尾加“试点版”')
  await press('在开头加“门店”')
  expect(values()).toEqual(['门店排班系统', '排班系统试点版'])
  await press('交换修改')
  expect(values()).toEqual(['门店排班系统试点版', '门店排班系统试点版'])
  await press('重置')
  expect(values()).toEqual(['排班系统', '排班系统'])
})

it('富文本演示区分远端收到加粗与 HTML 镜像写入，并可重放', async () => {
  const { page } = render({
    ...post,
    locale: 'en',
    sections: [{ figure: 'rich-text-mirror' }],
  })

  const figure = page.get('figure')
  const bold = () => figure.findAll('output strong').length
  const mirror = () => figure.get('code').text()

  const press = (label: string) =>
    figure.get(`button[aria-label="${label}"]`).trigger('click')

  expect(mirror()).toBe('<p>shift-swap approval</p>')
  await press('Bold')
  expect(bold()).toBe(1)
  await press('Deliver update')
  expect(bold()).toBe(2)
  expect(mirror()).toBe('<p>shift-swap approval</p>')
  await figure.get('input[type="range"]').setValue('300')
  expect(mirror()).toBe('<p><strong>shift-swap approval</strong></p>')
  await press('Replay')
  expect(bold()).toBe(0)
})

it('发起人恢复会话时优先从在线成员恢复，无人时用已有 HTML 填空片段', async () => {
  const { page } = render({ ...post, sections: [{ figure: 'rejoin-session' }] })
  const figure = page.get('figure')
  const options = figure.findAll('button')

  expect(figure.get('output').text()).toBe('Y.Doc')
  expect(figure.get('samp strong').text()).toBe('换班审批')
  await options[1].trigger('click')
  expect(figure.get('output').text()).toBe('HTML')
  expect(figure.get('samp').text()).toBe('换班审批')
  expect(figure.find('samp strong').exists()).toBe(false)
  expect(figure.get('[aria-live]').text()).toContain('空')
  await options[0].trigger('click')
  expect(figure.get('output').text()).toBe('Y.Doc')
  expect(figure.get('samp strong').text()).toBe('换班审批')
  expect(options[0].attributes('aria-pressed')).toBe('true')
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
  ['zh', '声明式模板引擎', '资源与分页的状态流转', '三页简历的分栏断点'],
  [
    'en',
    'The declarative template engine',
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

it('正文中的评论架构图解释版本与选区怎样汇合成线程', async () => {
  const { page } = render({
    ...post,
    sections: [{ figure: 'comment-architecture' }],
  })

  const figure = page.get('figure')

  const thread = figure
    .findAll('button')
    .find((node) => node.text().includes('版本内的线程'))

  expect(thread).toBeDefined()
  await thread!.trigger('click')
  expect(figure.get('[aria-live]').text()).toContain('scopeId')
  expect(figure.findAll('[data-highlighted="true"]')).toHaveLength(4)
})
