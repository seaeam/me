// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import TemplateSystemFigure from '../template-system-figure/index.vue'

it('直接在图上选工序，说明区只展示当前工序的信息', async () => {
  const figure = mount(TemplateSystemFigure, {
    props: { kind: 'template-system', locale: 'zh' },
  })

  const inspector = figure.get('.route-inspector')

  const word = figure
    .findAll('.route-board button')
    .find((b) => b.text() === 'Word 转换')!

  expect(inspector.get('h3').text()).toBe('声明式运行时')
  expect(inspector.findAll('button, a')).toHaveLength(0)
  await word.trigger('click')
  expect(word.attributes('aria-pressed')).toBe('true')
  expect(inspector.get('h3').text()).toBe('Word 转换')
  expect(inspector.get('p').text()).toContain('.doc')
  expect(inspector.findAll('button, a')).toHaveLength(0)
})
