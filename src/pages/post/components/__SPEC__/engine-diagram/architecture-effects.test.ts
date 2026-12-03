// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import EngineDiagram from '../../engine-diagram/index.vue'

it('沿项目名支路仅把新增词送到预览和对端表单，格式支路只加粗项目介绍', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'collaboration-architecture', locale: 'zh' },
  })

  const click = (label: string) =>
    figure.get(`button[aria-label="${label}"]`).trigger('click')

  const receipt = (label: string) => figure.get(`output[aria-label="${label}"]`)

  await click('追踪项目名修改')
  expect(receipt('对端表单').text()).toContain('门店排班系统试点版')
  expect(receipt('对端编辑器').find('strong').exists()).toBe(false)
  await click('追踪加粗修改')
  expect(receipt('对端编辑器').get('strong').text()).toBe('换班审批')
  expect(receipt('本地预览').get('strong').text()).toBe('换班审批')
  expect(receipt('对端表单').text()).toContain('<strong>')
  await click('会话频道')
  expect(receipt('对端编辑器').get('strong').text()).toBe('换班审批')
  expect(receipt('本地预览').find('strong').exists()).toBe(false)
  expect(receipt('对端表单').text()).not.toContain('<strong>')
})

it('版式、正文和字段映射可单独查看，解释器把原来的字段放回成品上', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'zh' },
  })

  const inspect = (name: string) =>
    figure.get(`.map-node[aria-label="${name}"]`).trigger('click')

  const ink = () => figure.get('.press-bed [data-field="project"]').element

  await inspect('已发布资源')
  expect(figure.get('.press-bed').attributes('aria-label')).toBe('已发布资源')

  const field = ink()

  await inspect('简历正文')
  expect(figure.get('.press-bed').text()).toContain('projectName')
  await inspect('字段映射')
  expect(figure.get('.press-bed').text()).toContain('item.title')
  await inspect('DeclarativeRenderer')
  expect(ink()).toBe(field)
  expect(ink().textContent).toContain('仓库盘点')
  await inspect('分页与打印')
  expect(figure.get('.press-bed').attributes('aria-label')).toBe('打印校样')
  expect(ink()).toBe(field)
})

it('手指按住节点时保持原图，松手点击才切换，键盘聚焦仍可预览', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'zh' },
  })

  const source = figure.get('button[aria-label="已发布资源"]')
  const schema = figure.get('button[aria-label="读取与校验"]')
  const caption = () => figure.get('.press-bed').attributes('aria-label')

  await source.trigger('pointerdown', { pointerType: 'touch' })
  await source.trigger('focus')
  expect(caption()).toBe('编辑校样')
  await source.trigger('pointerup', { pointerType: 'touch' })
  await source.trigger('click')
  expect(caption()).toBe('已发布资源')
  await schema.trigger('focus')
  expect(caption()).toBe('读取与校验')
})
