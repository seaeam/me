import { relative, resolve } from 'node:path'
import frontMatter from 'front-matter'
import MarkdownIt from 'markdown-it'
import type Token from 'markdown-it/lib/token.mjs'
import type { Plugin } from 'vite'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { issueParagraphs, markdownProjects } from '../server/markdown-github'
import { fetchIssue, projectPageSnapshot } from '../server/github-snapshots'
import { GitHubIssue } from '../src/components/github-issue/index'
import { linkAttributes } from '../src/lib/content-links'
import type {
  GitHubProjectProps,
  MarkdownSection,
} from '../src/lib/markdown-content'
import { blogFigures } from '../src/lib/markdown-content'
import { blogHeadings, highlightBlogCode } from './blog-markdown'

function parser(typographer: boolean) {
  return new MarkdownIt({
    html: true,
    linkify: true,
    typographer,
  }).use(markdownProjects)
}

const markdown = parser(true)
const verbatim = parser(false)

markdown.renderer.rules.table_open = () => '<div class="table-scroll"><table>\n'
markdown.renderer.rules.table_close = () => '</table></div>\n'
markdown.renderer.rules.link_open = (
  tokens,
  index,
  options,
  _env,
  renderer,
) => {
  const link = tokens[index]
  const { target, rel } = linkAttributes(link.attrGet('href') || '')

  if (target && rel) {
    link.attrSet('target', target)
    link.attrSet('rel', rel)
  }

  return renderer.renderToken(tokens, index, options)
}

interface IssueRenderOptions {
  blog?: boolean
  verbatim?: boolean
  liveIssues: boolean
  githubToken?: string
}

async function renderIssueCards(
  tokens: Token[],
  { liveIssues, githubToken }: IssueRenderOptions,
) {
  await Promise.all(
    issueParagraphs(tokens).map(
      async ({
        repository,
        number,
        href,
        title,
        fallbackStatus,
        paragraph,
        token,
      }) => {
        const issue = await fetchIssue(repository, number, githubToken)
        const status = issue?.status ?? fallbackStatus ?? undefined

        paragraph.attrJoin('class', 'github-issue-row')
        token.type = 'html_inline'
        token.content = await renderToString(
          h(GitHubIssue, {
            href,
            repository,
            number,
            title: issue?.title ?? title,
            status: liveIssues ? undefined : (status ?? '暂时无法获取状态'),
            snapshotStatus: liveIssues ? status : undefined,
          }),
        )
        token.children = null
      },
    ),
  )
}

async function firstProjectSnapshot(repo: string, token?: string) {
  try {
    return (await projectPageSnapshot(repo.toLowerCase(), 1, token)).value
  } catch (error) {
    console.warn(
      `[project-issues] ${repo}:`,
      error instanceof Error ? error.message : error,
    )
  }
}

export async function renderMarkdown(
  source: string,
  options: IssueRenderOptions,
) {
  const env = {}
  const tokens = (options.verbatim ? verbatim : markdown).parse(source, env)

  const render = (start: number, end: number) =>
    markdown.renderer.render(tokens.slice(start, end), markdown.options, env)

  const sections: MarkdownSection[] = []
  let start = 0

  const headings =
    options.blog && !options.verbatim ? blogHeadings(tokens) : undefined

  if (options.blog) await highlightBlogCode(tokens)

  await renderIssueCards(tokens, options)

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]

    if (
      token.type === 'html_block' &&
      token.content.trim() === '<ProductKeyboard>'
    ) {
      const end = tokens.findIndex(
        (item, position) =>
          position > index &&
          item.type === 'html_block' &&
          item.content.trim() === '</ProductKeyboard>',
      )

      if (end !== -1) {
        if (start < index) sections.push({ html: render(start, index) })

        sections.push({ productKeys: render(index + 1, end) })
        index = end
        start = end + 1
        continue
      }
    }

    const figure =
      options.blog && token.type === 'html_block' && token.level === 0
        ? blogFigures.find(
            (name) =>
              token.content.trim() ===
              `<figure data-blog-figure="${name}"></figure>`,
          )
        : undefined

    if (!figure && token.type !== 'github_project') continue

    if (start < index) sections.push({ html: render(start, index) })

    start = index + 1

    if (figure) {
      sections.push({ figure })
      continue
    }

    const project: GitHubProjectProps = token.meta

    sections.push({
      project,
      snapshot: project.showIssues
        ? await firstProjectSnapshot(project.repo, options.githubToken)
        : undefined,
    })
  }

  if (start < tokens.length)
    sections.push({ html: render(start, tokens.length) })

  return { sections, headings }
}

export function markdownContentPlugin(githubToken?: string): Plugin {
  return {
    name: 'site-content',
    async transform(source, id) {
      const liveIssues = id.endsWith('.md?live-issues')

      if (!liveIssues && !id.endsWith('.md')) return

      const { attributes, body } = frontMatter<Record<string, unknown>>(source)

      const sourcePath = relative(resolve('content'), id.split('?')[0])

      const content = await renderMarkdown(body, {
        verbatim: attributes.verbatim === true,
        blog: sourcePath.startsWith('posts/'),
        liveIssues,
        githubToken,
      })

      return {
        code:
          'export default ' +
          JSON.stringify({
            ...attributes,
            ...content,
            source: sourcePath,
          }),
        map: null,
      }
    },
  }
}
