// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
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

it.each(['no-preference', 'reduce'])(
  '键盘按 %s 偏好播放入场',
  async (motion) => {
    const home = await renderHome()
    const style = document.createElement('style')

    // jsdom 识别 screen，但不实现系统动效偏好的媒体查询。
    style.textContent = [
      '../../../styles/base.css',
      '../components/product-keyboard/style.css',
    ]
      .map((path) => readFileSync(resolve(import.meta.dirname, path), 'utf8'))
      .join('\n')
      .replaceAll(
        '(prefers-reduced-motion: no-preference)',
        motion === 'reduce' ? 'print' : 'screen',
      )
    document.head.append(style)
    document.body.append(home)

    try {
      const paragraph = getComputedStyle(home.querySelector('.prose p')!)
      const board = home.querySelector('.product-keyboard')!

      expect(getComputedStyle(board).animation).toBe(paragraph.animation)

      for (const cap of board.querySelectorAll('a, button')) {
        const animation = getComputedStyle(cap).animation

        if (motion === 'reduce') expect(animation).toBe('')
        else expect(animation).toContain('keycap-seat')
      }
    } finally {
      style.remove()
      home.remove()
    }
  },
)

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

it('七颗键帽各有独立轴座，装配时每个键位都由自己的轴座占位', async () => {
  const home = await renderHome()
  const board = home.querySelector('.product-keyboard')!
  const caps = [...board.querySelectorAll('a, button')]
  const sockets = caps.map((cap) => cap.closest('li'))

  expect(sockets).not.toContain(null)
  expect(new Set(sockets).size).toBe(7)
})
