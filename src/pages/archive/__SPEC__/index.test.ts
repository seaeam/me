// @vitest-environment jsdom
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { expect, it, vi } from 'vitest'
import type { Article } from '@/features/posts'
import { createBlogI18n } from '@/features/posts/i18n'
import ArchivePage from '../index.vue'

const { articles } = vi.hoisted(() => ({ articles: [] as Article[] }))

vi.mock('@/features/posts', () => ({ posts: articles }))

function mountArchive(locale: 'zh' | 'en' = 'zh') {
  return mount(ArchivePage, {
    props: { locale },
    global: {
      plugins: [createBlogI18n()],
      stubs: { RouterLink: RouterLinkStub },
    },
  })
}

it('按年份展示文章，标题链接保留文章目录名并编码空格', () => {
  articles.splice(
    0,
    articles.length,
    ...[
      {
        title: '第一篇',
        slug: '第一 篇',
        date: '2026-10-28',
        duration: '3 分钟',
      },
      { title: '第二篇', slug: 'second', date: '2026-02-20' },
      { title: '第三篇', slug: 'third', date: '2025-12-10' },
    ].map((article) => ({
      ...article,
      source: 'posts/' + article.slug + '/zh.md',
      sections: [],
    })),
  )

  const page = mountArchive()

  expect(page.findAll('.year-label').map((label) => label.text())).toEqual([
    '2026',
    '2025',
  ])
  expect(
    page
      .findAllComponents(RouterLinkStub)
      .find((link) => link.text().includes('第一篇'))
      ?.props('to'),
  ).toBe('/posts/' + encodeURIComponent('第一 篇'))
  expect(page.get('time').text()).toBe('10月28日')
  expect(page.text()).toContain('3 分钟')
  expect(page.text()).not.toContain('还没有发布文章。')
})

it('没有发布的文章时显示真实空状态', () => {
  articles.length = 0

  const page = mountArchive()

  expect(page.text()).toContain('还没有发布文章。')
  expect(page.find('.post-link').exists()).toBe(false)
})

it('英文归档使用英文空状态及页面标题', () => {
  articles.length = 0

  const page = mountArchive('en')

  expect(page.get('h1').text()).toBe('Blog')
  expect(page.text()).toContain('No posts yet.')
})

it('按 slug 优先显示当前语言的版本，无译文时显示语言并链接原文', async () => {
  const note = {
    slug: 'notes',
    date: '2025-10-28',
    title: '随笔',
    sections: [],
    source: 'posts/notes/zh.md',
  }

  articles.splice(
    0,
    articles.length,
    note,
    { ...note, locale: 'en', title: 'Notes' },
    { ...note, slug: 'daily', title: '日常' },
  )

  const page = mountArchive('en')

  expect(page.findAll('.post-link')).toHaveLength(2)
  expect(page.text()).not.toContain('随笔')
  expect(page.get('.post-link').text()).toContain('Notes')
  expect(page.get('.post-link').text()).toContain('Oct 28')

  const links = page.findAllComponents(RouterLinkStub)

  expect(links.find((link) => link.text().includes('Notes'))?.props('to')).toBe(
    '/en/posts/notes',
  )

  const fallback = links.find((link) => link.text().includes('日常'))

  expect(fallback?.props('to')).toBe('/posts/daily')
  expect(fallback?.text()).toContain('Chinese')

  await page.setProps({ locale: 'zh' })
  expect(page.get('.post-link').text()).toContain('随笔')
  expect(page.text()).not.toContain('Notes')
})

it('带翻译图标的链接单击切换语言，后退回到中文', async () => {
  articles.length = 0

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/posts', component: ArchivePage },
      { path: '/en/posts', component: ArchivePage, props: { locale: 'en' } },
    ],
  })

  await router.push('/posts')

  const page = mount(RouterView, {
    global: { plugins: [router, createBlogI18n()] },
  })

  expect(page.find('select').exists()).toBe(false)
  expect(page.find('details').exists()).toBe(false)

  const link = page.get('a[hreflang="en"]')

  expect(link.text()).toBe('English')
  expect(link.get('.i-ri-translate-2').attributes('aria-hidden')).toBe('true')
  await link.trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.path).toBe('/en/posts')
  expect(page.get('h1').text()).toBe('Blog')
  expect(page.get('a[hreflang="zh-CN"]').text()).toBe('Chinese')
  router.back()
  await flushPromises()
  expect(page.get('h1').text()).toBe('博客')
  expect(page.get('a[hreflang="en"]').attributes('href')).toBe('/en/posts')
})
