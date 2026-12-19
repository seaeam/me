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

it.each([
  ['gresume-collaboration', 'basin'],
  ['gresume-templates', 'harbour'],
  ['resume-inline-comments', 'tidal'],
  ['tools-recommend', 'summit'],
  ['factory-yard', 'factory'],
])('%s 展示原有的专属页头 %s', (slug, scene) => {
  const { page } = render({ ...post, slug })

  expect(page.get('.post-header canvas').attributes('data-scene')).toBe(scene)
  page.unmount()
})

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

it('在发布日期旁显示文章提供的阅读时长', () => {
  const { page } = render({ ...post, duration: '8 分钟' })

  expect(page.get('time').element.parentElement?.textContent).toContain(
    '· 8 分钟',
  )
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

it('发布记录图分别给出中断与提交之后的公开目录数量', async () => {
  const figure = await renderTemplateFigure('template-release')
  const status = () => figure.get('[role="status"]').text()

  expect(status()).toContain('12 张')
  expect(status()).toContain('63 套')
  await figure.get('button[aria-label="重试发布"]').trigger('click')
  expect(status()).toContain('74 张')
  expect(status()).toContain('100 套')
  await figure.get('button[aria-label="回看中断"]').trigger('click')
  expect(status()).toContain('63 套')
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

it('切换预览图资源时以同一批原图为比例基准', async () => {
  const figure = await renderTemplateFigure('gallery-bytes')

  expect(figure.get('output').text()).toContain('19.7%')
  await figure.get('button[aria-label="原预览图"]').trigger('click')
  expect(figure.get('output').text()).toContain('100%')
  await figure.get('button[aria-label="窄屏"]').trigger('click')
  await figure.get('button[aria-label="卡片小图"]').trigger('click')
  expect(figure.get('output').text()).toContain('23.2%')
})

it('拖动下载预算到缩略图总量时，整批小图刚好可以载入', async () => {
  const figure = await renderTemplateFigure('gallery-bytes')
  const budget = figure.get('input[type="range"]')

  await budget.setValue(347359)
  expect(figure.get('.budget-result').text()).toContain('还差 1 B')
  await budget.setValue(347360)
  expect(figure.get('.budget-result').text()).toContain('足够载入全部小图')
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

it('拖动版式对照分界时不改写简历中的绑定', async () => {
  const figure = await renderTemplateFigure('binding-change')
  const divider = figure.get('input[type="range"]')

  await divider.setValue(0)
  expect(divider.attributes('aria-valuetext')).toContain('编辑器 100%')
  await divider.setValue(100)
  expect(divider.attributes('aria-valuetext')).toContain('候选 100%')
  expect(figure.get('dd').text()).toBe('default@3')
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

it('错层履历按可见项目重新排版，隐藏和恢复首项时保留借展项目的字段键', async () => {
  const { renderMarkdown } = await import('../../../../build/render-markdown')

  const content = await renderMarkdown(
    '<figure data-blog-figure="staggered-record"></figure>',
    { liveIssues: false, blog: true },
  )

  const { page } = render({ ...post, ...content })
  const list = () => page.get('figure ol').findAll('li')
  const track = () => page.get('figure output').text()
  const fieldKey = 'project_experience/loans/projectName'
  const toggle = page.get('figure input[type="checkbox"]')

  expect(list()).toHaveLength(3)
  expect(list()[1].text()).toContain('借展登记')
  expect(track()).toContain('entryEven')
  expect(track()).toContain(fieldKey)

  await toggle.setValue(true)

  expect(list()).toHaveLength(2)
  expect(list()[0].text()).toContain('借展登记')
  expect(track()).toContain('entryOdd')
  expect(track()).toContain(fieldKey)

  await toggle.setValue(false)

  expect(list()).toHaveLength(3)
  expect(track()).toContain('entryEven')
})

it('点选经历可以核对该条目的字段键', async () => {
  const figure = await renderTemplateFigure('staggered-record')

  await figure.get('button[aria-label="展柜巡检"]').trigger('click')
  expect(figure.get('output').text()).toContain(
    'project_experience/rounds/projectName',
  )
})

it('打开历史链接时能查到发布时使用的输入', async () => {
  const figure = await renderTemplateFigure('share-sources')

  await figure.get('button[aria-label="打开历史链接"]').trigger('click')
  expect(figure.get('output').text()).toContain('素材清单')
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

it('五幅图的按钮文字不可选取，图注和正文仍可选取', () => {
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

  style.textContent = readFileSync(
    resolve(import.meta.dirname, '../components/figure-surface.css'),
    'utf8',
  )
  document.head.append(style)
  document.body.append(page.element)

  try {
    for (const figure of page.findAll('figure')) {
      expect(figure.find('button').exists()).toBe(true)

      for (const button of figure.findAll('button')) {
        expect(getComputedStyle(button.element).userSelect).toBe('none')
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

it('绘本的全宽样式不改变分栏图中纸张的宽度和边距', () => {
  const { page } = render({ ...post, sections: [{ figure: 'page-slices' }] })
  const paper = page.get('.folio-proof .press-proof').element
  const style = document.createElement('style')

  style.textContent = readFileSync(
    resolve(import.meta.dirname, '../components/prince-book/folio.css'),
    'utf8',
  )
  document.body.append(page.element)

  function layout() {
    const { width, marginInline } = getComputedStyle(paper)

    return { width, marginInline }
  }

  try {
    const initial = layout()

    document.head.append(style)
    expect(layout()).toEqual(initial)
  } finally {
    style.remove()
    page.unmount()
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
