import { expect, it, vi } from 'vitest'
import { renderMarkdown } from '../render-markdown'

it('按原文顺序输出正文与项目，只为启用 issue 的项目附加快照', async () => {
  const fetchPage = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json([]))

  vi.stubGlobal('fetch', fetchPage)

  const source = [
    '# 开头',
    '<GitHubProject repo="example/markdown" show-issues />',
    '中间段落',
    '<GitHubProject repo="example/other" />',
    '结尾',
  ].join('\n\n')

  const content = await renderMarkdown(source, { liveIssues: false })

  expect(content.sections).toEqual([
    { html: '<h1>开头</h1>\n' },
    {
      project: expect.objectContaining({ repo: 'example/markdown' }),
      snapshot: { issues: [], nextPage: null },
    },
    { html: '<p>中间段落</p>\n' },
    {
      project: expect.objectContaining({ repo: 'example/other' }),
      snapshot: undefined,
    },
    { html: '<p>结尾</p>\n' },
  ])
  expect(fetchPage).toHaveBeenCalledTimes(1)
})

it('静态 issue 卡片显示上游标题和状态，并转义标题中的 HTML', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ title: '修改 <style>', status: { name: 'In review' } }),
      ),
  )

  const { sections } = await renderMarkdown(
    '[旧标题](https://github.com/example/render/issues/34)',
    { liveIssues: false },
  )

  expect(sections).toEqual([
    { html: expect.stringContaining('data-status="In review"') },
  ])
  expect(sections[0]).toMatchObject({
    html: expect.stringContaining('修改 &lt;style&gt;'),
  })
})

it('实时卡片在断网时保留作者提供的标题和状态，供客户端恢复', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('离线')),
  )
  vi.spyOn(console, 'warn').mockImplementation(() => {})

  const { sections } = await renderMarkdown(
    '[作者记录](https://github.com/example/render/issues/35 "Todo")',
    { liveIssues: true },
  )

  expect(sections).toEqual([
    { html: expect.stringContaining('data-snapshot-status="Todo"') },
  ])
  expect(sections[0]).toMatchObject({
    html: expect.stringContaining('作者记录'),
  })
})

it('静态页面未能取得状态时向读者说明', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockRejectedValueOnce(new Error('离线')),
  )
  vi.spyOn(console, 'warn').mockImplementation(() => {})

  const { sections } = await renderMarkdown(
    '[作者记录](https://github.com/example/render/issues/36)',
    { liveIssues: false },
  )

  expect(sections).toEqual([
    { html: expect.stringContaining('暂时无法获取状态') },
  ])
})

it('保留首页键盘内的 Markdown 产品链接及前后正文', async () => {
  const source = [
    '公司',
    '<ProductKeyboard>',
    '- [![](/media/products/covey.png) Covey](https://example.com/covey)',
    '</ProductKeyboard>',
    '经历',
  ].join('\n\n')

  const { sections } = await renderMarkdown(source, { liveIssues: false })

  expect(sections).toEqual([
    { html: '<p>公司</p>\n' },
    { productKeys: expect.stringContaining('src="/media/products/covey.png"') },
    { html: '<p>经历</p>\n' },
  ])
})

it('逐字排版保留底本的英文引号、撇号和省略号，普通文章仍使用智能标点', async () => {
  const source = '"Don\'t go..."'

  const exact = await renderMarkdown(source, {
    liveIssues: false,
    verbatim: true,
  })

  const usual = await renderMarkdown(source, { liveIssues: false })

  expect(exact.sections).toEqual([{ html: "<p>&quot;Don't go...&quot;</p>\n" }])
  expect(usual.sections).toEqual([{ html: '<p>“Don’t go…”</p>\n' }])
})

it('逐字稿的章号保持原样，不额外插入跳转链接', async () => {
  const { sections } = await renderMarkdown('## I', {
    liveIssues: false,
    blog: true,
    verbatim: true,
  })

  expect(sections).toEqual([{ html: '<h2>I</h2>\n' }])
})
