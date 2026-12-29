// @vitest-environment jsdom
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

it('静态首页的产品键链接到对应官网，装饰键可以操作', async () => {
  const home = await renderHome()
  const board = home.querySelector('.product-keyboard')!

  expect(
    Array.from(board.querySelectorAll('a'), (link) => [
      link.textContent.trim(),
      link.getAttribute('href'),
    ]),
  ).toEqual(
    ['Covey', 'Enter', 'Framia', 'Combos'].map((name) => [
      name,
      `https://convergeai.com/${name.toLowerCase()}`,
    ]),
  )
  expect(
    Array.from(board.querySelectorAll('button[type="button"]'), (key) =>
      key.getAttribute('aria-label'),
    ),
  ).toEqual(['轻敲 seam 签名键', '轻敲笔尖键', '轻敲代码键'])
})
