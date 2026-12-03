// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, expect, it, vi } from 'vitest'
import App from '@/App.vue'
import { createBlogI18n } from '@/features/posts/i18n'
import { routes } from '../routes'

vi.mock('@unhead/vue', () => ({ useHead: vi.fn() }))
vi.mock('@/features/posts', () => ({
  posts: ['zh', 'en'].map((locale) => ({
    slug: 'gresume-template-system',
    source: 'posts/gresume-template-system/' + locale + '.md',
    locale,
    title: locale === 'en' ? 'Notes' : '笔记',
    date: '2026-11-29',
    sections: [],
  })),
}))
vi.mock('@/pages/home/index.vue', () => ({
  default: { template: '<p>Home</p>' },
}))
vi.mock('@/pages/projects/index.vue', () => ({
  default: { template: '<p>Projects</p>' },
}))

enableAutoUnmount(afterEach)
afterEach(() => localStorage.clear())

async function open(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })

  await router.push(path)

  const app = mount(App, {
    global: {
      plugins: [router, createBlogI18n()],
      stubs: { SiteBackground: true, ScrollToTop: true, ThemeToggle: true },
    },
  })

  await flushPromises()

  return { app, router }
}

it('首页、归档、项目和文章都在版权页脚显示一幅山景', async () => {
  const { app, router } = await open('/')

  for (const path of [
    '/',
    '/posts',
    '/projects',
    '/en/posts/gresume-template-system',
  ]) {
    await router.push(path)
    expect(app.findAll('footer .terrain-landscape')).toHaveLength(1)
    expect(app.findAll('.terrain-landscape')).toHaveLength(
      path.endsWith('/gresume-template-system') ? 2 : 1,
    )
    expect(app.findAll('.site-footer canvas[aria-hidden="true"]')).toHaveLength(
      1,
    )
    expect(app.get('.site-footer a[rel~="license"]').text()).toBe(
      'CC BY-NC-SA 4.0',
    )
  }
})

it('从列表或文章切换语言后，经项目页再回博客仍使用所选语言', async () => {
  const { app } = await open('/posts')

  await app.get('a[hreflang="en"]').trigger('click')
  await flushPromises()
  await app.get('nav a[href="/projects"]').trigger('click')
  await flushPromises()
  await app.get('nav a[aria-label="blog"]').trigger('click')
  await flushPromises()
  expect(app.get('main section').attributes('lang')).toBe('en')

  await app.get('.post-link').trigger('click')
  await flushPromises()
  await app.get('a[hreflang="zh-CN"]').trigger('click')
  await flushPromises()
  expect(app.get('article').attributes('lang')).toBe('zh-CN')
  expect(localStorage.getItem('mc-blog-locale')).toBe('zh')
  expect(app.get('nav a[aria-label="blog"]').attributes('href')).toBe('/posts')
})

it('新会话从默认列表恢复英文偏好，直达中文文章仍能阅读指定译本', async () => {
  localStorage.setItem('mc-blog-locale', 'en')

  const entry = await open('/posts?from=home')

  expect(entry.router.currentRoute.value.fullPath).toBe('/en/posts?from=home')
  entry.app.unmount()

  const { app } = await open('/posts/gresume-template-system')

  expect(app.get('article').attributes('lang')).toBe('zh-CN')
  expect(app.get('.post-back a').attributes('href')).toBe('/en/posts')
})

it('装饰树和页面共用截至页脚上方的裁切区域', async () => {
  const { app } = await open('/')
  const layer = app.get('site-background-stub').element.parentElement!

  expect(layer.contains(app.get('main').element)).toBe(true)
  expect(layer.contains(app.get('.site-footer').element)).toBe(false)
})
