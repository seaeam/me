// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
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

it('文章只在页头绘制地形，中英文译本使用相同的山景', async () => {
  const slug = 'gresume-template-system'
  const article = { ...post, slug, source: `posts/${slug}/zh.md` }
  const { page } = render(article)

  const header = () =>
    page.get('.post-header canvas[aria-hidden="true"]').attributes('data-scene')

  expect(header()).toBe('canyon')
  expect(page.findAll('canvas.terrain-landscape')).toHaveLength(1)
  await page.setProps({
    post: { ...article, locale: 'en', source: `posts/${slug}/en.md` },
  })
  expect(header()).toBe('canyon')
  page.unmount()
})

it.each(['zh', 'en'] as const)(
  '%s 版小王子从文章页进入同一幕日出',
  (locale) => {
    const { page } = render({ ...post, slug: 'le-petit-prince', locale })

    expect(page.find('.folio-screen .prince-opening').exists()).toBe(true)
    expect(page.find('.post-header canvas[data-scene="b612"]').exists()).toBe(
      true,
    )
    page.unmount()
  },
)

it('换到尚未设计页头的新文章时，保留标题并卸载上一篇的场景', async () => {
  const { page } = render({ ...post, slug: 'gresume-templates' })

  await page.setProps({ post })

  expect(page.get('h1').text()).toBe(post.title)
  expect(page.find('.post-header canvas').exists()).toBe(false)
  page.unmount()
})

it('每篇收录的文章都有配好的页头', () => {
  const directory = resolve(import.meta.dirname, '../../../../content/posts')

  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue

    const { page } = render({ ...post, slug: entry.name })

    expect(page.find('.post-header canvas').exists(), entry.name).toBe(true)
    page.unmount()
  }
})

it.each(['zh', 'en'] as const)(
  '%s 读者能在正文操作 Yard，也能打开独立地图',
  async (locale) => {
    const { page } = render({
      ...post,
      slug: 'factory-yard',
      locale,
      sections: [{ figure: 'factory-yard' }],
    })

    await flushPromises()

    const frame = page.get('iframe')
    const entry = frame.attributes('src')

    expect(frame.attributes('loading')).toBe('lazy')
    expect(entry).toBe('/factory-yard/?lang=' + locale)
    expect(frame.attributes('title')).toContain('Factory Yard')
    expect(page.get(`a[href="${entry}"]`).attributes('target')).toBe('_blank')
    page.unmount()
  },
)

it.each(['zh', 'en'] as const)(
  '%s 正文中的链接原位切换到重邮校园',
  async (locale) => {
    const { renderMarkdown } = await import('../../../../build/render-markdown')

    const content = await renderMarkdown(
      readFileSync(
        resolve(
          import.meta.dirname,
          '../../../../content/posts/factory-yard',
          locale + '.md',
        ),
        'utf8',
      ),
      { liveIssues: false, blog: true },
    )

    const { page } = render({
      ...post,
      ...content,
      slug: 'factory-yard',
      locale,
    })

    const url = '/cqupt-campus/?lang=' + locale
    const link = page.get('.post-body p a[href="' + url + '"]')

    const iframe = page.get('iframe').element
    const bringMapIntoView = vi.fn()

    Object.defineProperty(iframe, 'scrollIntoView', { value: bringMapIntoView })
    expect(
      iframe.compareDocumentPosition(link.element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    if (locale === 'zh')
      expect(link.element.parentElement?.textContent).toBe(
        '感觉挺有意思，因此我复刻了重邮的校园出来，看看',
      )

    await link.trigger('click')
    expect(bringMapIntoView).toHaveBeenCalledOnce()
    expect(page.get('iframe').element).not.toBe(iframe)

    const opened = new URL(page.get('iframe').element.src)

    expect(opened.pathname).toBe('/cqupt-campus/')
    expect(opened.searchParams.get('lang')).toBe(locale)
    expect(opened.searchParams.get('seed')).toMatch(/^[a-f0-9]{16}$/)
    expect(page.get('figcaption a[target="_blank"]').attributes('href')).toBe(
      opened.pathname + opened.search,
    )
    await page.get('figcaption button').trigger('click')
    expect(page.get('iframe').attributes('src')).toBe(
      '/factory-yard/?lang=' + locale,
    )
    page.unmount()
  },
)

it('切换译文时沿用打开的地图，只更新新窗口的入口语言', async () => {
  const article = {
    ...post,
    slug: 'factory-yard',
    sections: [{ figure: 'factory-yard' as const }],
  }

  const { page } = render({ ...article, locale: 'zh' })
  const iframe = page.get('iframe')
  const frame = iframe.element
  const postMessage = vi.fn()

  Object.defineProperty(frame, 'contentWindow', { value: { postMessage } })

  await page.setProps({ post: { ...article, locale: 'en' } })
  expect(postMessage).toHaveBeenCalledWith(
    { type: 'yard-locale', locale: 'en' },
    window.location.origin,
  )
  postMessage.mockClear()
  await iframe.trigger('load')
  expect(postMessage).toHaveBeenCalledWith(
    { type: 'yard-locale', locale: 'en' },
    window.location.origin,
  )
  expect(page.get('iframe').element).toBe(frame)
  expect(frame.getAttribute('src')).toBe('/factory-yard/?lang=zh')
  expect(page.get('figcaption a[target="_blank"]').attributes('href')).toBe(
    '/factory-yard/?lang=en',
  )
  page.unmount()
})

it('详情页展示传入文章的标题、发布日期和编译好的正文', () => {
  const { page } = render(post)

  expect(page.get('h1').text()).toBe(post.title)
  expect(page.get('time').text()).toContain('6月1日')
  expect(page.get('time').attributes('datetime')).toBe(post.date)
  expect(page.get('p').text()).toBe('笔记正文')
})

async function renderTemplateFigure(name: string, locale: 'zh' | 'en' = 'zh') {
  const { renderMarkdown } = await import('../../../../build/render-markdown')

  const content = await renderMarkdown(
    `<figure data-blog-figure="${name}"></figure>`,
    { liveIssues: false, blog: true },
  )

  return render({ ...post, ...content, locale }).page.get('figure')
}

it.each([
  ['template-release', '63 templates'],
  ['gallery-bytes', 'Original previews'],
  ['binding-change', 'Preview candidate'],
  ['staggered-record', 'Loan Register'],
  ['share-sources', 'Historical link'],
])('英文文章的 %s 图解使用英文正文、控件和反馈', async (kind, expected) => {
  const figure = await renderTemplateFigure(kind, 'en')

  expect(figure.text()).toContain(expected)

  for (const control of figure.findAll('button:not(:disabled), input')) {
    if (control.element.tagName === 'INPUT') await control.setValue(true)
    else await control.trigger('click')

    expect(figure.text()).not.toMatch(/\p{Script=Han}/u)
  }

  for (const control of figure.findAll('[aria-label]')) {
    expect(control.attributes('aria-label')).not.toMatch(/\p{Script=Han}/u)
  }
})

it('缩略图对照按所选视口显示同一批图片的新旧字节数', async () => {
  const figure = await renderTemplateFigure('gallery-bytes')

  expect(figure.text()).toContain('1,765,686 B')
  expect(figure.text()).toContain('347,360 B')

  await figure.get('button[aria-label="窄屏"]').trigger('click')

  expect(figure.text()).toContain('392,382 B')
  expect(figure.text()).toContain('91,068 B')
  expect(figure.text()).toContain('2 张')
})

it('正文改变后，必须重新预览才能写入绑定', async () => {
  const figure = await renderTemplateFigure('binding-change')
  const apply = figure.get('button[aria-label="应用模板"]')

  await figure.get('button[aria-label="改项目名"]').trigger('click')
  expect(apply.attributes('disabled')).toBeDefined()
  await figure.get('button[aria-label="预览候选"]').trigger('click')
  expect(apply.attributes('disabled')).toBeUndefined()
  await apply.trigger('click')
  expect(figure.get('dd').text()).toBe('staggered-record@1')
})

it('换版图中撤销仅还原模板绑定，保留改过的项目名', async () => {
  const figure = await renderTemplateFigure('binding-change')

  await figure.get('button[aria-label="应用模板"]').trigger('click')
  expect(figure.get('dd').text()).toBe('staggered-record@1')
  await figure.get('button[aria-label="改项目名"]').trigger('click')
  await figure.get('button[aria-label="撤销换版"]').trigger('click')

  expect(figure.findAll('dd').map((field) => field.text())).toEqual([
    'default@3',
    '馆际借展登记',
  ])
})

it('分享演示在保存后更新当前链接，历史链接始终保留发布时的项目', async () => {
  const figure = await renderTemplateFigure('share-sources')

  const counts = () =>
    figure.findAll('ul').map((list) => list.findAll('li').length)

  const save = figure.get('button')

  expect(counts()).toEqual([3, 3, 3])
  await figure.get('input').setValue(true)
  expect(counts()).toEqual([2, 3, 3])
  await save.trigger('click')
  expect(counts()).toEqual([2, 2, 3])
  await figure.get('input').setValue(false)
  await save.trigger('click')
  expect(counts()).toEqual([3, 3, 3])
})

it('模板系统总图把定义与正文接入解释器，点选分页模块可查看输出契约', async () => {
  const { renderMarkdown } = await import('../../../../build/render-markdown')

  const content = await renderMarkdown(
    '<figure data-blog-figure="template-system"></figure>',
    { liveIssues: false, blog: true },
  )

  const { page } = render({ ...post, ...content })
  const figure = page.get('figure')
  const edges = figure.findAll('g[role="img"] title').map((edge) => edge.text())

  expect(edges).toContain('资源读取与协议校验 → 声明式运行时')
  expect(edges).toContain('内容适配 → 声明式运行时')

  const pagination = figure
    .findAll('button')
    .find((b) => b.text().includes('A4 分页与打印'))

  await pagination!.trigger('click')
  expect(figure.get('[aria-live="polite"]').text()).toContain('布局签名')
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

it('协同文章在同一张图中显示两种重连结果，可一次重播', async () => {
  const { page } = render({ ...post, sections: [{ figure: 'rejoin-session' }] })
  const figure = page.get('figure')
  const [online, alone] = figure.findAll('output')

  expect(online.get('strong').text()).toBe('换班审批')
  expect(alone.text()).toBe(online.text())
  expect(alone.find('strong').exists()).toBe(false)
  await figure.get('button').trigger('click')
  expect(online.text()).toBe('')
  expect(alone.text()).toBe('')
  page.unmount()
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

it('读者可直接在正文中改写引文，观察同一版本的讨论', async () => {
  const { page } = render({
    ...post,
    sections: [{ figure: 'comment-architecture' }],
  })

  const figure = page.get('figure')
  const action = figure.get('button')

  expect(action.text()).toBe('加上“结算页”')
  await action.trigger('click')
  expect(figure.get('mark').text()).toBe('首屏耗时')
  await action.trigger('click')
  expect(figure.find('mark').exists()).toBe(false)
  expect(figure.get('aside blockquote').text()).toContain('计时到首屏内容出现')
})
