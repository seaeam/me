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
it('在写回边界两侧对照预览', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'rich-text-mirror', locale: 'en' },
  })

  await f.get('button[aria-label="Bold"]').trigger('click')
  await f.get('button[aria-label="Deliver update"]').trigger('click')
  await f.get('button[aria-label="300 ms"]').trigger('click')
  expect(f.get('code').text()).toContain('<strong>')
  await f.get('button[aria-label="299 ms"]').trigger('click')
  expect(f.get('code').text()).not.toContain('<strong>')
})
it('拖动收件箱时序头可以来回观察光标', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'inbox-handoff', locale: 'en' },
  })

  await f.get('input[type=range]').setValue(3)
  expect(f.findAll('samp')[1].text()).toBe('Store Ros|ter Pilot')
})
it('读者无需操作就能对照两种恢复结果，整张图只有一个刷新入口', () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'rejoin-session', locale: 'en' },
  })

  expect(f.findAll('button').map((button) => button.text())).toEqual([
    'Replay refresh',
  ])

  const [online, alone] = f.findAll('output')

  expect(online.get('strong').text()).toBe('shift-swap approval')
  expect(alone.text()).toBe('shift-swap approval')
  expect(alone.find('strong').exists()).toBe(false)
  expect(f.text()).toContain('saved')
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

it('拖送格式包只更新发起人的编辑器，镜像保留旧 HTML', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'rich-text-mirror', locale: 'en' },
  })

  await f.get('button[aria-label="Bold"]').trigger('click')

  const channel = f.get('button[aria-label="Deliver update"]')

  vi.spyOn(channel.element, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 200, 50),
  )
  for (const [type, x] of [
    ['pointerdown', 12],
    ['pointermove', 158],
    ['pointerup', 172],
  ] as const) {
    await channel.trigger(type, {
      pointerId: 2,
      button: 0,
      clientX: x,
      clientY: 20,
    })
  }

  expect(f.findAll('output strong')).toHaveLength(2)
  expect(f.get('code').text()).toBe('<p>shift-swap approval</p>')
})

it('沿传输线拖到两个站点之间时，保留手指位置并展示最近一步', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'inbox-handoff', locale: 'en' },
  })

  const track = f.get<HTMLInputElement>('input[type=range]')

  await track.setValue('1.35')
  expect(track.element.value).toBe('1.35')
  expect(f.get('button[aria-current="step"]').text()).toBe('Merge edits')
  expect(f.findAll('samp')[1].text()).toBe('Ros|ter Pilot')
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

it('在写回边界来回移动时，同一处纸面文字持续显示', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'rich-text-mirror', locale: 'en' },
  })

  const preview = f.get('.preview-sheet output').element

  await f.get('button[aria-label="Bold"]').trigger('click')
  await f.get('button[aria-label="Deliver update"]').trigger('click')
  await f.get('button[aria-label="300 ms"]').trigger('click')
  expect(f.get('.preview-sheet output').element).toBe(preview)
  await f.get('button[aria-label="299 ms"]').trigger('click')
  expect(f.get('.preview-sheet output').element).toBe(preview)
})

it('回放中再次刷新会重新从空文档开始，两条结果始终在原位', async () => {
  vi.useFakeTimers()

  const f = mount(CollaborationFigure, {
    props: { kind: 'rejoin-session', locale: 'zh' },
  })

  try {
    const action = f.get('button')
    const [online, alone] = f.findAll('output')

    await action.trigger('click')
    await vi.advanceTimersToNextTimerAsync()
    expect(online.find('strong').exists()).toBe(true)
    await action.trigger('click')
    expect(online.text()).toBe('')
    await vi.advanceTimersToNextTimerAsync()
    expect(online.find('strong').exists()).toBe(true)
    expect(alone.text()).toBe('')
    await vi.runAllTimersAsync()
    expect(f.findAll('output').map((field) => field.element)).toEqual([
      online.element,
      alone.element,
    ])
    expect(alone.text()).toBe('换班审批')
  } finally {
    f.unmount()
    vi.useRealTimers()
  }
})

it('双端各自保留原有词块，只在前后插入交换来的文字', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'concurrent-names', locale: 'en' },
  })

  const bases = () =>
    f.findAll('output span').filter((part) => part.text() === 'Roster')

  const before = bases().map((part) => part.element)

  expect(before).toHaveLength(2)
  await f.get('button[aria-label="Prepend “Store”"]').trigger('click')
  await f.get('button[aria-label="Append “Pilot”"]').trigger('click')
  await f.get('button[aria-label="Exchange edits"]').trigger('click')
  bases().forEach((part, i) => expect(part.element).toBe(before[i]))
})

it('点原文即可修改字重，两个读数分别标出编辑器与预览当前的格式', async () => {
  const f = mount(CollaborationFigure, {
    props: { kind: 'rich-text-mirror', locale: 'zh' },
  })

  const edit = f.get('button[aria-label="加粗"]')

  const weights = () =>
    ['发起人的编辑器', '发起人的预览'].map((name) =>
      f.get(`[role="group"][aria-label="${name}"]`).get('small').text(),
    )

  expect(edit.text()).toContain('换班审批')
  await edit.get('output').trigger('click')
  expect(edit.attributes('aria-pressed')).toBe('true')
  expect(weights()).toEqual(['常规', '常规'])
  await f.get('button[aria-label="送达更新"]').trigger('click')
  await f.get('button[aria-label="299 ms"]').trigger('click')
  expect(weights()).toEqual(['粗体', '常规'])
  expect(f.get('[aria-live]').text()).toContain('还差 1 ms')
  await f.get('button[aria-label="300 ms"]').trigger('click')
  expect(weights()).toEqual(['粗体', '粗体'])
})
