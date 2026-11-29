// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import CollaborationFigure from '../collaboration-figure/index.vue'

it('两端可分别加粗、送达，停笔满 300 ms 才写回，可倒回查看和重放', async () => {
  const figure = mount(CollaborationFigure, {
    props: { kind: 'rich-text-mirror', locale: 'zh' },
  })

  const toggle = figure.get('button[aria-label="加粗"]')
  const deliver = figure.get('button[aria-label="送达更新"]')
  const clock = figure.get<HTMLInputElement>('input[type="range"]')
  const bold = () => figure.findAll('output strong').length
  const html = () => figure.get('code').text()

  expect(deliver.attributes('disabled')).toBeDefined()
  await toggle.trigger('click')
  expect(bold()).toBe(1)
  await deliver.trigger('click')
  expect(bold()).toBe(2)
  await clock.setValue('299')
  expect(html()).toBe('<p>换班审批</p>')
  await clock.setValue('300')
  expect(html()).toBe('<p><strong>换班审批</strong></p>')
  await clock.setValue('120')
  expect(bold()).toBe(2)
  await toggle.trigger('click')
  await deliver.trigger('click')
  expect(clock.element.value).toBe('0')
  await clock.setValue('300')
  expect(html()).toBe('<p>换班审批</p>')
  await figure.get('button[aria-label="重新演示"]').trigger('click')
  expect(bold()).toBe(0)
  expect(clock.attributes('disabled')).toBeDefined()
})

it('播放时保留旧 HTML 直到计时结束，重置会取消尚未完成的写回', async () => {
  vi.useFakeTimers()

  const figure = mount(CollaborationFigure, {
    props: { kind: 'rich-text-mirror', locale: 'zh' },
  })

  const press = (label: string) =>
    figure.get(`button[aria-label="${label}"]`).trigger('click')

  const clock = figure.get<HTMLInputElement>('input[type="range"]')

  try {
    await press('加粗')
    await press('送达更新')
    await press('播放计时')
    await vi.advanceTimersByTimeAsync(160)
    expect(Number(clock.element.value)).toBeGreaterThan(0)
    expect(figure.get('code').text()).toBe('<p>换班审批</p>')
    await vi.advanceTimersByTimeAsync(160)
    expect(clock.element.value).toBe('300')
    expect(figure.get('code').text()).toBe('<p><strong>换班审批</strong></p>')
    await press('播放计时')
    await press('重新演示')
    await vi.advanceTimersByTimeAsync(400)
    expect(clock.element.value).toBe('0')
  } finally {
    figure.unmount()
    vi.useRealTimers()
  }
})

it('接收端先合并文档，再写入项目名，下一帧恢复光标', async () => {
  const figure = mount(CollaborationFigure, {
    props: { kind: 'inbox-handoff', locale: 'zh' },
  })

  const stages = figure.findAll('ol button')
  const values = () => figure.findAll('samp').map((field) => field.text())

  expect(stages.map((button) => button.text())).toEqual([
    '解码消息',
    '合并字符',
    '写入字段',
    '恢复光标',
  ])
  expect(values()).toEqual(['排班系统试点版', '排班|系统试点版'])
  await stages[1].trigger('click')
  expect(values()).toEqual(['门店排班系统试点版', '排班|系统试点版'])
  await stages[2].trigger('click')
  expect(values()).toEqual(['门店排班系统试点版', '门店排班系统试点版'])
  expect(figure.get('[aria-live]').text()).toContain('isResettingRef')
  await stages[3].trigger('click')
  expect(stages[3].attributes('aria-current')).toBe('step')
  expect(values()).toEqual(['门店排班系统试点版', '门店排班|系统试点版'])
  expect(figure.get('[aria-live]').text()).toContain('焦点')
  await stages[0].trigger('click')
  expect(values()).toEqual(['排班系统试点版', '排班|系统试点版'])
})
