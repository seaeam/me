import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import frontMatter from 'front-matter'
import { expect, it } from 'vitest'
import { renderMarkdown } from '../../../../build/render-markdown'

it.each([
  ['gresume-templates', 'zh', 'measure', '92–186'],
  ['gresume-templates', 'en', 'measure', '92–186'],
  ['gresume-collaboration', 'zh', 'anchor', '把整段 HTML 写回 Automerge'],
  [
    'gresume-collaboration',
    'en',
    'anchor',
    'writes the whole HTML string into Automerge',
  ],
  ['resume-inline-comments', 'zh', 'edit', '首屏耗时'],
  ['resume-inline-comments', 'en', 'edit', 'load time'],
])('%s 的 %s 正文标出示例中的关键位置', async (slug, locale, ink, phrase) => {
  const path = resolve('content/posts', slug, locale + '.md')
  const { body } = frontMatter(readFileSync(path, 'utf8'))

  const { sections } = await renderMarkdown(body, {
    liveIssues: false,
    blog: true,
  })

  const terms: Record<string, string> = {
    'gresume-templates': '<code data-ink="persist">sidebar</code>',
    'gresume-collaboration': '<code data-ink="edit">Y.Doc</code>',
    'resume-inline-comments': '<code data-ink="edit">exactQuote</code>',
  }

  expect(
    sections.some((s) => 'html' in s && s.html.includes(terms[slug])),
  ).toBe(true)

  const marks = sections.flatMap((section) =>
    'html' in section
      ? (section.html.match(/<mark\b[^>]*>.*?<\/mark>/g) ?? [])
      : [],
  )

  expect(marks).toContain(`<mark data-ink="${ink}">${phrase}</mark>`)
})
