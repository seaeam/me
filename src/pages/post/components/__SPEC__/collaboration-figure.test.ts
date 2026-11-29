// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import CollaborationFigure from '../collaboration-figure/index.vue'

it('按加粗、远端送达、镜像写回的顺序标出当前事件，重放后清空标记', async () => {
  const figure = mount(CollaborationFigure, {
    props: { kind: 'rich-text-mirror', locale: 'zh' },
  })

  const events = figure.findAll('ol li')

  expect(events).toHaveLength(3)
  expect(figure.find('[aria-current="step"]').exists()).toBe(false)

  for (const [i, label] of ['加粗', 'yjs-update', 'getHTML()'].entries()) {
    await figure.get('button').trigger('click')
    expect(events[i].attributes('aria-current')).toBe('step')
    expect(events[i].text()).toContain(label)
    expect(figure.findAll('[aria-current="step"]')).toHaveLength(1)
  }

  await figure.get('button').trigger('click')
  expect(figure.find('[aria-current="step"]').exists()).toBe(false)
  expect(figure.get('code').text()).toBe('<p>Button</p>')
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
  expect(values()).toEqual(['UI Kit v2', 'UI| Kit v2'])
  await stages[1].trigger('click')
  expect(values()).toEqual(['Web UI Kit v2', 'UI| Kit v2'])
  await stages[2].trigger('click')
  expect(values()).toEqual(['Web UI Kit v2', 'Web UI Kit v2'])
  expect(figure.get('[aria-live]').text()).toContain('isResettingRef')
  await stages[3].trigger('click')
  expect(stages[3].attributes('aria-current')).toBe('step')
  expect(values()).toEqual(['Web UI Kit v2', 'Web UI| Kit v2'])
  expect(figure.get('[aria-live]').text()).toContain('焦点')
  await stages[0].trigger('click')
  expect(values()).toEqual(['UI Kit v2', 'UI| Kit v2'])
})
