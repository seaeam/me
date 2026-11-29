import { createMemoryHistory, createRouter } from 'vue-router'
import { expect, it, vi } from 'vitest'
import { postPath, sections } from '../sections'
import { routes } from '../routes'

const { post } = vi.hoisted(() => ({
  post: {
    title: '文章标题',
    date: '2026-01-01',
    slug: '笔记 1',
    sections: [{ html: '<p>内容</p>' }],
    source: 'posts/笔记 1/zh.md',
  },
}))

const { original, translation } = vi.hoisted(() => ({
  original: { ...post, slug: '草稿', title: '草稿', locale: 'zh' },
  translation: { ...post, slug: '草稿', title: 'Draft', locale: 'en' },
}))

vi.mock('@/features/posts', () => ({ posts: [post, original, translation] }))
vi.mock('@/pages/home/index.vue', () => ({ default: {} }))

it('导航和文章路径均能解析，文章详情路由携带原文和页面标题', () => {
  const router = createRouter({ history: createMemoryHistory(), routes })

  expect(router.resolve('/').name).toBe('home')
  expect(router.resolve(sections.posts.path).meta.title).toBe('博客')
  expect(router.resolve(sections.projects.path).meta.title).toBe(
    sections.projects.label,
  )

  const article = router.resolve(postPath(post.slug))

  expect(article.meta.title).toBe(post.title)
  expect(article.matched[0].props.default).toEqual({ post })
})

it('中英文深链各自匹配对应正文，互换路径保留 slug', () => {
  const router = createRouter({ history: createMemoryHistory(), routes })
  const path = '/posts/' + encodeURIComponent(original.slug)
  const en = router.resolve('/en' + path)

  expect(en.matched[0]?.props.default).toEqual({
    post: translation,
    translationPath: path,
  })
  expect(router.resolve(path).matched[0].props.default).toEqual({
    post: original,
    translationPath: '/en' + path,
  })
  expect(en.meta).toMatchObject({ locale: 'en', title: 'Draft' })
  expect(router.getRoutes().map((route) => route.path)).not.toContain(
    '/en' + postPath(post.slug),
  )
})

it('直接打开英文归档时使用英文列表和标题', () => {
  const router = createRouter({ history: createMemoryHistory(), routes })
  const archive = router.resolve('/en/posts')

  expect(archive.matched[0]?.props.default).toEqual({ locale: 'en' })
  expect(archive.meta).toMatchObject({ locale: 'en', title: 'Blog' })
})
