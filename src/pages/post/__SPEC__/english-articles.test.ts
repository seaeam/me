import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import frontMatter from 'front-matter'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import { expect, it } from 'vitest'
import { createBlogI18n } from '@/features/posts/i18n'
import { renderMarkdown } from '../../../../build/render-markdown'
import PostPage from '../index.vue'

it.each([
  'gresume-templates',
  'gresume-collaboration',
  'resume-inline-comments',
])('英文文章 %s 的正文与图解使用英文', async (slug) => {
  const source = 'content/posts/' + slug + '/en.md'

  const { body, attributes } = frontMatter<{
    title: string
    date: string
    duration: string
  }>(readFileSync(resolve(source), 'utf8'))

  const content = await renderMarkdown(body, { liveIssues: false, blog: true })

  const post = {
    ...attributes,
    ...content,
    slug,
    source,
    locale: 'en' as const,
  }

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:path(.*)*', component: PostPage }],
  })

  const app = createSSRApp(() =>
    h(PostPage, { post, translationPath: '/posts/' + slug }),
  )
    .use(router)
    .use(createBlogI18n())

  await router.push('/en/posts/' + slug)

  const html = await renderToString(app)

  expect(html.match(/.{0,12}\p{Script=Han}.{0,12}/u)?.[0]).toBeUndefined()
})
