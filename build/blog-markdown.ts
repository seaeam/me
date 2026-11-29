import { bundledLanguages, codeToHtml, type BundledLanguage } from 'shiki'
import Token from 'markdown-it/lib/token.mjs'
import { escapeHtml } from 'markdown-it/lib/common/utils.mjs'
import type { BlogHeading } from '../src/lib/markdown-content'

export function blogHeadings(tokens: Token[]) {
  const headings: BlogHeading[] = []
  const used = new Set<string>()

  for (const [index, heading] of tokens.entries()) {
    if (heading.type !== 'heading_open' || heading.tag === 'h1') continue

    const inline = tokens[index + 1]

    const text = (inline.children ?? [])
      .map((part) => (part.type === 'html_inline' ? '' : part.content))
      .join('')
      .trim()

    const base =
      text
        .toLowerCase()
        .replace(/[^\p{L}\p{M}\p{N}\s-]+/gu, '')
        .trim()
        .replace(/\s+/g, '-') || 'section'

    let id = base

    for (let suffix = 2; used.has(id); suffix++) id = base + '-' + suffix

    used.add(id)
    heading.attrSet('id', id)

    const anchor = new Token('html_inline', '', 0)

    anchor.content = `<a class="header-anchor" href="#${id}" aria-label="${escapeHtml(text)}">#</a>`
    inline.children?.unshift(anchor)
    headings.push({ id, text, level: Number(heading.tag.slice(1)) })
  }

  return headings
}

export async function highlightBlogCode(tokens: Token[]) {
  await Promise.all(
    tokens
      .filter((token) => token.type === 'fence')
      .map(async (token) => {
        const fence = token.info.trim().split(/\s+/)[0]
        const language = fence === 'terminal' ? 'bash' : fence

        const lang = Object.hasOwn(bundledLanguages, language)
          ? (language as BundledLanguage)
          : 'text'

        const html = await codeToHtml(token.content.replace(/\n$/, ''), {
          lang,
          themes: { light: 'vitesse-light', dark: 'vitesse-dark' },
          defaultColor: false,
        })

        token.type = 'html_block'
        token.content =
          fence === 'terminal'
            ? '<div class="blog-terminal"><div class="terminal-bar" aria-hidden="true"><i></i><i></i><i></i></div>' +
              html +
              '</div>\n'
            : html + '\n'
      }),
  )
}
