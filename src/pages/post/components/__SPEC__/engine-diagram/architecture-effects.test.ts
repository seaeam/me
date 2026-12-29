// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import EngineDiagram from '../../engine-diagram/index.vue'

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
