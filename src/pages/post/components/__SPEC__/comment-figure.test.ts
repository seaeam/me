// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import CommentFigure from '../comment-figure/index.vue'

it.each([
  ['zh', '空格', 8, '[11, 15)'],
  ['en', 'Space', 17, '[22, 31)'],
] as const)(
  '字素尺标明空格并保留原文中的偏移（%s）',
  async (locale, title, offset, range) => {
    const figure = mount(CommentFigure, {
      props: { kind: 'comment-relocation', locale },
    })

    await figure.get('[role="combobox"]').trigger('click')
    await figure.findAll('[role="option"]')[2].trigger('click')

    const space = figure.get(`[data-offset="${offset}"]`)

    expect(space.attributes('title')).toBe(title)
    expect(space.element.textContent).toBe(' ')
    expect(figure.get('output').text()).toBe(range)
    figure.unmount()
  },
)

it('重排后按引文与前后文定位，歧义时保留讨论直到重新关联', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'zh' },
  })

  const draft = async (index: number) => {
    await figure.get('[role="combobox"]').trigger('click')
    await figure.findAll('[role="option"]')[index].trigger('click')
  }

  const range = () => figure.get('output').text()

  expect(figure.get('mark').text()).toBe('首屏耗时')
  expect(range()).toBe('[4, 8)')
  await draft(1)
  expect(range()).toBe('[7, 11)')
  await draft(2)
  expect(range()).toBe('[11, 15)')
  await draft(3)
  expect(figure.find('mark').exists()).toBe(false)
  expect(range()).toBe('detached · ambiguous')
  await figure.get('button[aria-label="关联第一处"]').trigger('click')
  expect(range()).toBe('[2, 6)')
  await figure.get('button[aria-label="关联第二处"]').trigger('click')
  expect(range()).toBe('[10, 14)')
  await draft(4)
  expect(figure.find('mark').exists()).toBe(false)
  expect(range()).toBe('detached · quote_missing')

  await figure.get('input[type="text"]').setValue('👩🏽‍💻首屏耗时')
  expect(range()).toBe('[1, 5)')
  expect(figure.get('[role="combobox"]').text()).toContain('自行改稿')
  expect(figure.text()).toContain('计时到首屏内容出现，还是到页面可交互？')
})

it('改稿列表用方向键预览候选，Esc 取消，Enter 确认后更新引文', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'zh' },
  })

  const picker = figure.get('[role="combobox"]')
  const key = (value: string) => picker.trigger('keydown', { key: value })

  await key('ArrowDown')
  expect(picker.attributes('aria-expanded')).toBe('true')
  await key('End')
  expect(picker.attributes('aria-activedescendant')).toBe(
    figure.findAll('[role="option"]')[4].attributes('id'),
  )
  await key('Escape')
  expect(picker.attributes('aria-expanded')).toBe('false')
  expect(figure.get('output').text()).toBe('[4, 8)')
  await key('Enter')
  await key('ArrowDown')
  await key('Enter')
  expect(figure.get('output').text()).toBe('[7, 11)')
  await picker.trigger('click')
  expect(figure.get('[role="option"][aria-selected="true"]').text()).toBe(
    '补上结算页',
  )
  figure.unmount()
})

it('收到 47 的通知仍保留游标 42，取得线程与事件后才推进，重复通知可忽略', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'en' },
  })

  const cursor = () => figure.get('output').text()

  const press = async (label: string) => {
    const button = figure
      .findAll('button')
      .find((item) => item.attributes('aria-label') === label)

    expect(button, label).toBeDefined()
    await button!.trigger('click')
  }

  expect(cursor()).toBe('42')
  await press('Deliver notice 47')
  expect(cursor()).toBe('42')
  expect(figure.get('[aria-current="step"]').text()).toContain('invalidate(47)')
  await press('Fetch missed events')
  expect(figure.get('[aria-current="step"]').text()).toContain('listEvents(42)')
  expect(cursor()).toBe('42')
  await press('Apply returned threads')
  expect(cursor()).toBe('47')
  await press('Deliver 47 again')
  expect(figure.get('[aria-live] p[aria-hidden="false"]').text()).toContain(
    'ignored',
  )
  expect(cursor()).toBe('47')
  await press('Replay')
  expect(cursor()).toBe('42')
})

it('拖动事件回放时游标只在应用回复后推进', async () => {
  const f = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'en' },
  })

  const scrub = f.get('input[type=range]')

  await scrub.setValue(3)
  expect(f.get('output').text()).toBe('47')
  await scrub.setValue(2)
  expect(f.get('output').text()).toBe('42')
})

it('引文消失后仍在同一条讨论中收到回复，重新演示还原正文和讨论', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-architecture', locale: 'en' },
  })

  const action = figure.get('button')
  const question = figure.get('aside blockquote').element

  await action.trigger('click')
  await action.trigger('click')
  expect(action.text()).toBe('Read the reply')
  expect(figure.find('.reply').exists()).toBe(false)
  await action.trigger('click')
  expect(figure.get('.reply').text()).toContain(
    'When the first-screen content appears.',
  )
  expect(figure.get('aside blockquote').element).toBe(question)
  expect(figure.find('mark').exists()).toBe(false)
  expect(action.text()).toBe('Start again')
  await action.trigger('click')
  expect(figure.get('mark').text()).toBe('load time')
  expect(figure.find('.reply').exists()).toBe(false)
  expect(figure.get('ins').attributes('aria-hidden')).toBe('true')
  expect(action.text()).toBe('Insert “checkout”')
})

it('轻点完成之前，触摸、悬停和键盘聚焦都不推进演示', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-architecture', locale: 'zh' },
  })

  const action = figure.get('button')

  await action.trigger('pointerenter')
  await action.trigger('pointerdown', { pointerType: 'touch' })
  await action.trigger('focus')
  expect(action.text()).toBe('加上“结算页”')
  await action.trigger('click')
  expect(action.text()).toBe('替换“首屏耗时”')
})

it('关闭改稿菜单时立即移出读屏和点击范围，再次打开即可选择', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'en' },
  })

  const trigger = figure.get('[role="combobox"]')
  const menu = figure.get('[role="listbox"]')

  await trigger.trigger('click')
  expect(menu.element.hasAttribute('inert')).toBe(false)
  await trigger.trigger('keydown', { key: 'Escape' })
  expect(menu.attributes('aria-hidden')).toBe('true')
  expect(menu.element.hasAttribute('inert')).toBe(true)
  await trigger.trigger('click')
  await menu.findAll('[role="option"]')[1].trigger('click')
  expect(figure.get('output').text()).toBe('[15, 24)')
  figure.unmount()
})
