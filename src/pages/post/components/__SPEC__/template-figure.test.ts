// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import TemplateFigure from '../template-figure/index.vue'

it('切换为双栏后，同一份技能内容出现在侧栏', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'templates', locale: 'zh' },
  })

  const button = figure
    .findAll('button')
    .find((item) => item.text() === '深蓝侧栏')

  expect(button).toBeDefined()
  expect(figure.get('.paper-main').text()).toContain('SQL')
  await button!.trigger('click')
  expect(button!.attributes('aria-pressed')).toBe('true')
  expect(figure.get('.paper-sidebar').text()).toContain('SQL')
  expect(figure.get('.paper-main').text()).not.toContain('SQL')
})

it('英语读者可顺着管线查看分区分页时的输入和输出', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'pipeline', locale: 'en' },
  })

  const button = figure
    .findAll('button')
    .find((item) => item.text() === 'Paginate')

  expect(button).toBeDefined()
  await button!.trigger('click')
  expect(figure.get('[aria-live]').text()).toContain('3 pages')
  expect(figure.get('[aria-live]').text()).toContain('sidebar')
  expect(button!.attributes('aria-pressed')).toBe('true')
})

it('点选项目活字后可核对字段键，换版时该项目仍在主栏', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'templates', locale: 'en' },
  })

  await figure
    .get('button[aria-label="Inspect project field"]')
    .trigger('click')
  await figure.get('.figure-controls button:nth-child(2)').trigger('click')
  expect(figure.get('[aria-live]').text()).toContain(
    'project_experience/p1/projectName',
  )
  expect(figure.get('[aria-live]').text()).toContain('main')
})

it('把产物送入下一步，输入、输出和当前工序同步改变', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'pipeline', locale: 'zh' },
  })

  await figure.get('button[aria-label="送入下一道工序"]').trigger('click')
  expect(figure.get('button[aria-pressed=true]').text()).toBe('解释节点')
  expect(figure.get('[aria-live]').text()).toContain('declarative-page@1')
})
