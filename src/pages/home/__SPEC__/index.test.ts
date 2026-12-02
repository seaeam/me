// @vitest-environment jsdom
import { renderToString } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderMarkdown } from '../../../../build/render-markdown'
import { expect, it, vi } from 'vitest'
import HomePage from '../index.vue'

vi.mock('../../../../server/github-snapshots', () => ({
  projectPageSnapshot: () => ({ value: { issues: [], nextPage: null } }),
}))

vi.mock('@content/home.md?live-issues', async () => {
  const { default: source } = await import('@content/home.md?raw')

  return {
    default: {
      source: 'home.md',
      ...(await renderMarkdown(source, { liveIssues: true })),
    },
  }
})

async function renderHome() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: HomePage }],
  })

  const home = document.createElement('article')

  home.innerHTML = await renderToString(HomePage, {
    global: { plugins: [router] },
  })

  return home
}

it('每个产品入口使用原版官方图标，图标与名称共同链接到相应官网', async () => {
  const home = await renderHome()

  const links = home.querySelectorAll('ul:has(img[src^="/media/products/"]) a')

  expect(
    Array.from(links, (link) => [
      link.textContent.trim(),
      link.querySelector('img')?.getAttribute('src'),
      link.getAttribute('href'),
    ]),
  ).toEqual(
    ['Covey', 'Enter', 'Framia', 'Combos'].map((name) => [
      name,
      `/media/products/${name.toLowerCase()}.png`,
      `https://convergeai.com/${name.toLowerCase()}`,
    ]),
  )
})

it('四个产品入口与三颗可操作的装饰键在静态首页分别使用链接和按钮', async () => {
  const home = await renderHome()
  const board = home.querySelector('.product-keyboard')!

  expect(
    Array.from(board.querySelectorAll('a'), (key) => key.textContent.trim()),
  ).toEqual(['Covey', 'Enter', 'Framia', 'Combos'])
  expect(
    Array.from(board.querySelectorAll('button[type="button"]'), (key) =>
      key.getAttribute('aria-label'),
    ),
  ).toEqual(['轻敲 seam 签名键', '轻敲笔尖键', '轻敲代码键'])
})
