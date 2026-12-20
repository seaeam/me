// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { enableAutoUnmount, mount, renderToString } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { renderMarkdown } from '../../../../build/render-markdown'
import { afterEach, expect, it, vi } from 'vitest'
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

enableAutoUnmount(afterEach)
afterEach(() => vi.useRealTimers())

function homeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: HomePage }],
  })
}

async function renderHome() {
  const home = document.createElement('article')

  home.innerHTML = await renderToString(HomePage, {
    global: { plugins: [homeRouter()] },
  })

  return home
}

async function openHome(at: string) {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(at))

  const home = mount(HomePage, {
    global: {
      plugins: [homeRouter()],
      stubs: { ProductKeyboard: true, ProjectIssues: true },
    },
  })

  await nextTick()

  return home
}

it('北京时间 12 月 18 日零点起给首页名字戴帽，保留原本的标题', async () => {
  const home = await openHome('2026-12-17T23:59:59+08:00')
  const heading = home.get('h1')

  expect(heading.find('.santa-hat').exists()).toBe(false)
  await vi.advanceTimersByTimeAsync(1000)
  expect(heading.find('.santa-hat').exists()).toBe(true)
  expect(heading.text()).toBe('seam')
})

it('跨年后戴到元旦结束，不用刷新页面', async () => {
  const home = await openHome('2028-01-01T23:59:59+08:00')

  expect(home.find('h1 .santa-hat').exists()).toBe(true)
  await vi.advanceTimersByTimeAsync(1000)
  expect(home.find('h1 .santa-hat').exists()).toBe(false)
})

it('圣诞帽是独立可点的缆车入口，名字保持为原来的文字', async () => {
  const home = await openHome('2026-12-25T12:00:00+08:00')

  expect(home.find('button.santa-hat').exists()).toBe(true)
  expect(home.get('h1').text()).toBe('seam')
})

it('实习计时从北京时间 2026 年 11 月 24 日零点开始', async () => {
  const home = await openHome('2026-11-23T23:59:59+08:00')

  const row = home
    .get('a[href="https://convergeai.com/"]')
    .element.closest('p')!

  expect(row.querySelector('button')).toBeNull()
  await vi.advanceTimersByTimeAsync(1000)
  expect(
    row.querySelector('button')?.getAttribute('aria-label') ?? '',
  ).toContain('实习第 1 天')
})

it('正式环境从入职当天算第 1 天，点开显示从零点起的累计时长', async () => {
  vi.stubEnv('DEV', false)
  try {
    const home = await openHome('2026-12-20T12:00:00+08:00')
    const clock = home.get('[data-internship] button')

    expect(clock.attributes('aria-label')).toContain('实习第 27 天')
    await clock.trigger('click')
    expect(clock.attributes('aria-label')).toContain('636 小时 00 分 00 秒')
  } finally {
    vi.unstubAllEnvs()
  }
})

it('切回后台停留的首页时按当前时刻校准实习日和圣诞帽', async () => {
  const home = await openHome('2026-12-17T18:00:00+08:00')
  const clock = home.get('.internship-clock')

  expect(clock.attributes('aria-label')).toContain('第 24 天')
  vi.setSystemTime(new Date('2026-12-20T12:00:00+08:00'))
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
  expect(clock.attributes('aria-label')).toContain('第 27 天')
  expect(home.find('.santa-hat').exists()).toBe(true)
})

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

      const dots = board.querySelectorAll('.signature-key svg use')

      expect(dots.length).toBeGreaterThan(1)
      for (const dot of dots) {
        const drift = getComputedStyle(dot).animation

        if (motion === 'reduce') expect(drift).toBe('')
        else expect(drift).toContain('signature-drift')
      }

      const icon = board.querySelector('.product-key-row img')!
      const transition = getComputedStyle(icon).transition

      if (motion === 'reduce') expect(transition).toBe('')
      else expect(transition).toContain('filter')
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

it('签名聚拢后，相邻两颗粒子之间仍留有间隙', async () => {
  const home = await renderHome()
  const signature = home.querySelector('.signature-key svg')!
  const diameter = Number(signature.getAttribute('stroke-width'))
  const layers = Array.from(signature.querySelectorAll('use'))

  const offsets = layers.map((layer) =>
    Math.abs(Number(layer.getAttribute('stroke-dashoffset'))),
  )

  const [dash, gap] = layers[0]
    .getAttribute('stroke-dasharray')!
    .split(' ')
    .map(Number)

  offsets.push(dash + gap)
  for (let i = 1; i < offsets.length; i++) {
    expect(offsets[i] - offsets[i - 1] - dash - diameter).toBeGreaterThan(1)
  }
})
