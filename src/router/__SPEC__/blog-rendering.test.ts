import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { expect, it, vi } from 'vitest'
import { createBlogI18n } from '@/features/posts/i18n'
import { routes } from '../routes'

vi.mock('@/features/posts', () => ({ posts: [] }))
vi.mock('@/pages/home/index.vue', () => ({ default: {} }))

async function renderPath(path: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  const app = createSSRApp(RouterView).use(router).use(createBlogI18n())

  await router.push(path)

  return renderToString(app)
}

it.each([
  ['/posts', 'zh-CN'],
  ['/en/posts', 'en'],
])('静态归档 %s 在博客内容上标明语言 %s', async (path, lang) => {
  const page = await renderPath(path)

  expect(page).toMatch(new RegExp('<section[^>]*lang="' + lang + '"'))
})
