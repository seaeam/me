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

it('切换模板时 仓库盘点 始终在主栏，两条技能连同熟练程度一起移动', async () => {
  const figure = mount(TemplateFigure, {
    props: { kind: 'templates', locale: 'zh' },
  })

  for (const [i, region] of ['.paper-main', '.paper-sidebar'].entries()) {
    await figure.findAll('button')[i].trigger('click')
    expect(figure.get('.paper-main').text()).toContain('仓库盘点')
    expect(figure.get(region).text()).toContain('SQL · 熟练')
    expect(figure.get(region).text()).toContain('Python · 良好')
  }
})

it('沿管线拖动可检查同一份正文的输出', async () => {
  const f = mount(TemplateFigure, { props: { kind: 'pipeline', locale: 'en' } })

  await f.get('input[type=range]').setValue(3)
  expect(f.get('[aria-live]').text()).toContain('PDF')
})
it('在纸面内切换技能区域，保留同一项目内容', async () => {
  const f = mount(TemplateFigure, {
    props: { kind: 'templates', locale: 'zh' },
  })

  await f.get('button[aria-label="切换技能区域"]').trigger('click')
  expect(f.get('.paper-sidebar').text()).toContain('Python')
  expect(f.get('.paper-main').text()).toContain('仓库盘点')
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
