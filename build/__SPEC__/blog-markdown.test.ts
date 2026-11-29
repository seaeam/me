import { expect, it } from 'vitest'
import { renderMarkdown } from '../render-markdown'

const options = { liveIssues: false, blog: true }

it('博客目录使用可读的标题文字和唯一锚点，正文链接指向同一标题', async () => {
  const page = await renderMarkdown(
    '## 从 `JSON` 开始\n\n### 分页\n\n## 分页\n\n## 分页-2',
    options,
  )

  expect(page).toMatchObject({
    headings: [
      { id: '从-json-开始', text: '从 JSON 开始', level: 2 },
      { id: '分页', text: '分页', level: 3 },
      { id: '分页-2', text: '分页', level: 2 },
      { id: '分页-2-2', text: '分页-2', level: 2 },
    ],
  })
  expect(page.sections[0]).toMatchObject({
    html: expect.stringContaining('href="#从-json-开始"'),
  })
})

it('代码示例在构建时带上明暗两套 Vitesse 颜色，并保留原文', async () => {
  const { sections } = await renderMarkdown(
    ['~~~ts', 'const key = "template"', '~~~'].join('\n'),
    options,
  )

  const section = sections[0]

  expect(section).toMatchObject({
    html: expect.stringContaining('vitesse-dark'),
  })
  expect(section).toMatchObject({
    html: expect.stringContaining('--shiki-light:'),
  })
  expect(section).toMatchObject({ html: expect.stringContaining('template') })
})

it('终端围栏保留命令行并显示终端窗口', async () => {
  const { sections } = await renderMarkdown(
    '~~~terminal\npnpm test\n~~~',
    options,
  )

  expect(sections[0]).toMatchObject({
    html: expect.stringContaining('class="blog-terminal"'),
  })
})

it('正文中的交互图保留在对应段落之间', async () => {
  const { sections } = await renderMarkdown(
    ['前文', '<figure data-blog-figure="templates"></figure>', '后文'].join(
      '\n\n',
    ),
    options,
  )

  expect(sections).toEqual([
    { html: '<p>前文</p>\n' },
    { figure: 'templates' },
    { html: '<p>后文</p>\n' },
  ])
})

it('架构、运行时和分页图作为图解渲染入口进入正文', async () => {
  const kinds = ['architecture', 'runtime', 'page-slices']

  const source = kinds
    .map((kind) => '<figure data-blog-figure="' + kind + '"></figure>')
    .join('\n\n')

  const { sections } = await renderMarkdown(source, options)

  expect(sections).toEqual(kinds.map((figure) => ({ figure })))
})

it('协作架构与三幅演示图按行文顺序进入正文', async () => {
  const kinds = [
    'collaboration-architecture',
    'concurrent-names',
    'rich-text-mirror',
    'rejoin-session',
  ]

  const { sections } = await renderMarkdown(
    kinds
      .map((kind) => `<figure data-blog-figure="${kind}"></figure>`)
      .join('\n\n'),
    options,
  )

  expect(sections).toEqual(kinds.map((figure) => ({ figure })))
})
