// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import SiteHeader from '../site-header/index.vue'
import ThemeToggle from '../site-header/theme-toggle.vue'

enableAutoUnmount(afterEach)

it('切换到英文博客列表后，主导航保留相同的当前页标记', async () => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/posts', '/en/posts', '/projects'].map((path) => ({
      path,
      component: {},
    })),
  })

  await router.push('/posts')

  const header = mount(SiteHeader, {
    global: {
      plugins: [router],
      stubs: { SiteSignature: true, ThemeToggle: true },
    },
  })

  const blog = header.get('a[href="/posts"]')

  expect(blog.attributes('aria-current')).toBe('page')
  await router.push('/en/posts')
  expect(blog.attributes('aria-current')).toBe('page')
  await router.push('/projects')
  expect(blog.attributes('aria-current')).toBeUndefined()
  expect(header.get('a[href="/projects"]').attributes('aria-current')).toBe(
    'page',
  )
})

afterEach(() => {
  delete document.documentElement.dataset.theme
  document.documentElement.classList.remove('theme-fade')
  localStorage.clear()
})

it('首次切换以系统主题为起点，随后切换并记住用户的选择', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)',
  }))

  const button = mount(ThemeToggle).get('button')

  await button.trigger('click')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('mc-theme')).toBe('light')

  await button.trigger('click')
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('mc-theme')).toBe('dark')
})

it('浏览器禁止写入存储时仍能切换当前页面的主题', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Storage is disabled', 'SecurityError')
  })

  await mount(ThemeToggle).get('button').trigger('click')

  expect(document.documentElement.dataset.theme).toBe('dark')
})
