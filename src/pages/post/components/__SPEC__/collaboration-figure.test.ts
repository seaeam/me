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

it('只发送发起人的修改时，另一方向仍然待发送', async () => {
  const figure = mount(CollaborationFigure, {
    props: { kind: 'concurrent-names', locale: 'en' },
  })

  const press = (label: string) =>
    figure.get('button[aria-label="' + label + '"]').trigger('click')

  await press('Prepend “Store”')
  await press('Append “Pilot”')
  await press('Send to collaborator')
  expect(figure.findAll('output').map((el) => el.text())).toEqual([
    'Store Roster',
    'Store Roster Pilot',
  ])
  await press('Send to host')
  expect(figure.findAll('output').map((el) => el.text())).toEqual([
    'Store Roster Pilot',
    'Store Roster Pilot',
  ])
})

it('待发送的改名可沿消息轨拖到对端，松手前不会送达', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'concurrent-names', locale: 'zh' },
  })

  await f.get('button[aria-label="在开头加“门店”"]').trigger('click')

  const rail = f.get('button[aria-label="发给协作者"]')

  vi.spyOn(rail.element, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 300, 48),
  )

  const pointer = (type: string, x: number) =>
    rail.trigger(type, { pointerId: 1, button: 0, clientX: x, clientY: 22 })

  await pointer('pointerdown', 20)
  await pointer('pointermove', 260)
  expect(f.findAll('output')[1].text()).toBe('排班系统')
  await pointer('pointerup', 285)
  expect(f.findAll('output')[1].text()).toBe('门店排班系统')
})

it('一次刷新先询问在线成员，再对照实时粗体与上次保存的普通字重', async () => {
  vi.useFakeTimers()

  const f = mount(CollaborationFigure, {
    props: { kind: 'rejoin-session', locale: 'zh' },
  })

  try {
    const [online, alone] = f.findAll('output')

    await f.get('button').trigger('click')
    expect(online.text()).toBe('')
    expect(alone.text()).toBe('')
    expect(f.get('[role="status"]').text()).toContain('询问')
    await vi.advanceTimersToNextTimerAsync()
    expect(online.get('strong').text()).toBe('换班审批')
    expect(alone.text()).toBe('')
    expect(f.text()).toContain('读取上次保存')
    await vi.runAllTimersAsync()
    expect(alone.text()).toBe('换班审批')
    expect(alone.find('strong').exists()).toBe(false)
    expect(online.get('strong').text()).toBe(alone.text())
  } finally {
    f.unmount()
    vi.useRealTimers()
  }
})
