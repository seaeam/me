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

it('前面插入文字或另一处引文时，保留原高亮节点以连续移动到新位置', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'zh' },
  })

  const original = figure.get('mark').element

  for (const [index, expected] of [
    [1, '[7, 11)'],
    [2, '[11, 15)'],
  ] as const) {
    await figure.get('[role="combobox"]').trigger('click')
    await figure.findAll('[role="option"]')[index].trigger('click')
    expect(figure.get('mark').element).toBe(original)
    expect(figure.get('output').text()).toBe(expected)
  }

  figure.unmount()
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

it('可直接对照首次通知和重复通知，图中的游标与补读范围随所选步骤变化', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'zh' },
  })

  const select = async (name: string) => {
    const button = figure
      .findAll('button')
      .find((item) => item.text().includes(name))

    expect(button, name).toBeDefined()
    await button!.trigger('click')
  }

  expect(figure.get('output').text()).toBe('42')
  await select('忽略重复通知')
  expect(figure.get('[aria-current="step"]').text()).toContain('invalidate(47)')
  expect(figure.get('output').text()).toBe('47')
  expect(figure.get('[aria-live] p[aria-hidden="false"]').text()).toContain(
    '忽略',
  )
  await select('接收通知')
  expect(figure.get('output').text()).toBe('42')
  expect(figure.get('[aria-live]').text()).toContain('实时频道')
  await select('请求补读')
  expect(figure.get('[aria-current="step"]').text()).toContain('listEvents(42)')
  expect(figure.text()).toContain('正在补读 5 条事件')
})

it('连续改选步骤时，当前事件和朗读的说明跟随最后一次操作', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'zh' },
  })

  const steps = figure.findAll('.trace button')
  const marker = () => figure.get('[aria-current="location"]').text()

  await steps[2].trigger('click')
  expect(marker()).toBe('47')
  await steps[0].trigger('click')
  expect(marker()).toBe('42')
  expect(figure.get('[aria-live] p[aria-hidden="false"]').text()).toContain(
    '游标停在 42',
  )
})

it('可以在原文与改稿之间来回对照且保留编辑的文字', async () => {
  const f = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'zh' },
  })

  await f.get('input[type=text]').setValue('快看首屏耗时')
  await f.get('button[aria-label="对照原文"]').trigger('click')
  expect(f.get('blockquote').text()).toBe('📱 监测首屏耗时')
  expect(f.get('output').text()).toBe('[2, 6)')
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

it('校样左右翻稿会移动引文，首尾稿禁用对应方向', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'zh' },
  })

  const previous = figure.get('button[aria-label="上一稿"]')
  const next = figure.get('button[aria-label="下一稿"]')

  expect(previous.element.hasAttribute('disabled')).toBe(true)
  await next.trigger('click')
  expect(figure.get('output').text()).toBe('[7, 11)')
  await previous.trigger('click')
  expect(figure.get('output').text()).toBe('[4, 8)')
  await figure.get('[role="combobox"]').trigger('click')
  await figure.findAll('[role="option"]')[4].trigger('click')
  expect(next.element.hasAttribute('disabled')).toBe(true)
  figure.unmount()
})

it('事件补读后才展示作者原话，重复通知和回看都对应当时的回复数', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'zh' },
  })

  const replies = () => figure.findAll('q')
  const steps = figure.findAll('.trace button')

  await steps[1].trigger('click')
  expect(replies()).toHaveLength(0)
  await steps[2].trigger('click')
  expect(replies().map((reply) => reply.text())).toEqual(['到首屏内容出现'])
  await steps[3].trigger('click')
  expect(replies()).toHaveLength(1)
  await steps[0].trigger('click')
  expect(replies()).toHaveLength(0)
  figure.unmount()
})

it('首屏把原句和它的提问放在一起，只提供一个改稿入口', () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-architecture', locale: 'zh' },
  })

  expect(figure.findAll('button')).toHaveLength(1)
  expect(figure.get('button').text()).toBe('加上“结算页”')
  expect(figure.get('mark').text()).toBe('首屏耗时')
  expect(figure.get('aside blockquote').text()).toContain('还是到页面可交互')
  expect(figure.get('aside').attributes('aria-label')).toBe('本版本的讨论')
})

it('对照原文把旧区间投到改稿的字素上，并同时保留重定位后的引文', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-relocation', locale: 'zh' },
  })

  await figure.get('button[aria-label="下一稿"]').trigger('click')

  const compare = figure.get('button[aria-label="对照原文"]')

  await compare.trigger('click')
  expect(figure.get('blockquote mark').text()).toBe('首屏耗时')
  expect(
    figure
      .findAll('.glyph.old-offset')
      .map((g) => g.text())
      .join(''),
  ).toBe('结算页首')
  expect(figure.get('.pinned mark').text()).toBe('首屏耗时')
  await figure.get('input[type="text"]').setValue('📱 监测')
  expect(figure.findAll('.glyph.old-offset')).toHaveLength(0)
  expect(figure.get('.old-reading').text()).toContain('∅')
  await compare.trigger('click')
  expect(figure.find('blockquote').exists()).toBe(false)
  figure.unmount()
})

it('补读的五条事件从日志进入审阅端，重复通知只触及已有的 47', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'zh' },
  })

  const steps = figure.findAll('.trace button')

  await steps[0].trigger('click')
  expect(figure.find('[aria-label="正在补读 5 条事件"]').exists()).toBe(false)
  await steps[1].trigger('click')

  const batch = figure.get('ol[aria-label="正在补读 5 条事件"]')
  const events = batch.findAll('li')

  expect(events.map((event) => event.text())).toEqual([
    '43',
    '44',
    '45',
    '46',
    '47',
  ])
  await steps[2].trigger('click')
  expect(figure.get('ol[aria-label="5 条事件已应用"] li').element).toBe(
    events[0].element,
  )
  await steps[3].trigger('click')
  expect(
    figure.get('ol[aria-label="5 条事件已应用"]').findAll('li'),
  ).toHaveLength(5)
  expect(figure.get('.notice.duplicate').text()).toContain('47')
  await steps[0].trigger('click')
  expect(figure.find('[aria-label="5 条事件已应用"]').exists()).toBe(false)
  figure.unmount()
})

it('加字移动原有高亮，替换指标移除高亮，两个动作都保留原来的提问', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-architecture', locale: 'zh' },
  })

  const action = figure.get('button')
  const quote = figure.get('mark').element
  const question = figure.get('aside blockquote').element

  await action.trigger('click')
  expect(figure.get('ins').text()).toBe('结算页')
  expect(figure.get('mark').element).toBe(quote)
  expect(action.text()).toBe('替换“首屏耗时”')
  await action.trigger('click')
  expect(figure.find('mark').exists()).toBe(false)
  expect(figure.get('.passage').text()).toBe('接口耗时')
  expect(figure.get('aside cite').text()).toContain('首屏耗时')
  expect(figure.get('aside blockquote').element).toBe(question)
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

it('手指按住并拖动回放时图内跟手，松开后恢复步骤间过渡', async () => {
  const figure = mount(CommentFigure, {
    props: { kind: 'comment-recovery', locale: 'zh' },
  })

  const track = figure.get('.scrub-track')

  await track.trigger('pointermove', { buttons: 1, pointerType: 'touch' })
  expect(figure.get('.recovery').classes()).toContain('scrubbing')
  await track.trigger('pointercancel')
  expect(figure.get('.recovery').classes()).not.toContain('scrubbing')
  await track.trigger('pointermove', { buttons: 0, pointerType: 'mouse' })
  expect(figure.get('.recovery').classes()).not.toContain('scrubbing')
  figure.unmount()
})
