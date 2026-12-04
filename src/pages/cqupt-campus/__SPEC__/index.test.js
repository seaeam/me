// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import Campus from '../index.vue'

it('资料加载失败时可重试，成功的空资料单独反馈', async () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())

  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    })

  vi.stubGlobal('fetch', fetch)

  const page = mount(Campus)

  expect(page.get('[role="status"]').text()).toContain('正在加载')
  await flushPromises()
  expect(page.get('[role="status"]').text()).toContain('加载失败')
  await page.get('[role="status"] button').trigger('click')
  await flushPromises()
  expect(page.get('[role="status"]').text()).toContain('暂无')
  page.unmount()
})

it('沿用小城的线稿图版和读者上次选择的主题', async () => {
  localStorage.setItem('factory-yard-theme', 'dark')

  const media = new EventTarget()

  vi.stubGlobal('matchMedia', () => media)
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    }),
  )

  const page = mount(Campus, { attachTo: document.body })

  await flushPromises()
  expect(page.find('figure .cap .sites').exists()).toBe(true)
  expect(page.get('#pause').attributes('title')).toBe('暂停（空格）')
  expect(page.get('.fine').text()).toBe(
    '拖动平移 · 滚轮缩放 · 点击物件查看详情',
  )
  expect(page.get('.coarse').text()).toBe(
    '拖动平移 · 双指缩放 · 轻点物件查看详情',
  )
  expect(document.documentElement.dataset.theme).toBe('dark')
  await page.get('#theme').trigger('click')
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('factory-yard-theme')).toBe('light')
  page.unmount()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

it('校园对象到达而绘图器还未就绪时，地点按钮会等待', async () => {
  const { readFileSync } = await import('node:fs')

  const dataset = (name) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => ({
      ok: true,
      json: async () => dataset(url.includes('atlas') ? 'atlas' : 'campus'),
    })),
  )
  vi.doMock('../view', () => ({
    mountCampus() {
      throw new Error('WebGL unavailable')
    },
  }))

  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const page = mount(Campus)

  await vi.waitFor(() =>
    expect(page.get('.sites button').attributes('disabled')).toBeDefined(),
  )
  expect(page.get('button[aria-label="老图书馆"]').attributes('title')).toBe(
    '老图书馆 (L)',
  )
  page.unmount()
  error.mockRestore()
  vi.doUnmock('../view')
})

it('顶部沿用小城的地点链接，舞台只保留六个地图工具', async () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => {})),
  )

  const page = mount(Campus)

  expect(page.find('select').exists()).toBe(false)
  expect(page.findAll('.tools button')).toHaveLength(6)
  page.unmount()
})

it('校园复用小城详情面板的状态、动作区和关闭后的焦点', async () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [] }),
    })),
  )

  const page = mount(Campus, { attachTo: document.body })

  await flushPromises()
  expect(page.get('#card').attributes('hidden')).toBeDefined()
  expect(page.get('#cardRows').element.tagName).toBe('DL')
  expect(page.get('#cardFollow').element.parentElement.id).toBe('cardFoot')
  await page.get('#cardClose').trigger('click')
  expect(document.activeElement.id).toBe('view')
  page.unmount()
})
