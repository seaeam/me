// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import TemplateFigure from '../template-figure/index.vue'

it('键盘聚焦或悬停管线步骤时联动输入输出，移开回到点选的步骤', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'pipeline', locale: 'en' },
  })

  const steps = figure.findAll('button')
  const detail = () => figure.get('[aria-live]').text()

  await steps[1].trigger('click')
  await steps[3].trigger('focus')
  expect(detail()).toContain('PDF')
  await steps[3].trigger('blur')
  await steps[2].trigger('pointerenter', { pointerType: 'mouse' })
  expect(detail()).toContain('3 pages')
  await steps[2].trigger('pointerleave')
  expect(detail()).toContain('declarative-page@1')
})

it.each(['templates', 'pipeline'] as const)(
  '%s 图解标题下直接呈现选项，两种语言均省去操作提示',
  (kind) => {
    for (const locale of ['zh', 'en'] as const) {
      const figure = mount(TemplateFigure, { props: { kind, locale } })
      const caption = figure.get('figcaption')

      expect(caption.text()).toBe(caption.get('strong').text())
      expect(figure.findAll('button').length).toBeGreaterThan(1)
    }
  },
)

it('切换为双栏后，同一份技能内容出现在侧栏', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'templates', locale: 'zh' },
  })

  const button = figure
    .findAll('button')
    .find((item) => item.text() === '深蓝侧栏')

  expect(button).toBeDefined()
  expect(figure.get('.paper-main').text()).toContain('TypeScript')
  await button!.trigger('click')
  expect(button!.attributes('aria-pressed')).toBe('true')
  expect(figure.get('.paper-sidebar').text()).toContain('TypeScript')
  expect(figure.get('.paper-main').text()).not.toContain('TypeScript')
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

it('切换模板时 UI Kit 始终在主栏，两条技能连同熟练程度一起移动', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'templates', locale: 'zh' },
  })

  for (const [i, region] of ['.paper-main', '.paper-sidebar'].entries()) {
    await figure.findAll('button')[i].trigger('click')
    expect(figure.get('.paper-main').text()).toContain('UI Kit')
    expect(figure.get(region).text()).toContain('TypeScript · 熟练')
    expect(figure.get(region).text()).toContain('CSS · 良好')
  }
})
