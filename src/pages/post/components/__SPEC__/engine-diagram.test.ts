// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import EngineDiagram from '../engine-diagram/index.vue'

it('选择纸页联动到主栏区间，并保留已耗尽的侧栏', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'page-slices', locale: 'en' },
  })

  const buttons = figure.findAll('button')

  expect(buttons).toHaveLength(3)
  await buttons[1].trigger('click')
  expect(buttons[1].attributes('aria-pressed')).toBe('true')
  expect(figure.get('[aria-live]').text()).toContain('92–186')
  expect(figure.get('[aria-live]').text()).toContain('94')
  expect(figure.get('[aria-live]').text()).toContain('background')
  await buttons[2].trigger('focus')
  expect(figure.get('[aria-live]').text()).toContain('186–241')
  await buttons[2].trigger('blur')
  expect(figure.get('[aria-live]').text()).toContain('92–186')
})

it('重试失败素材后，资源先就绪，分页要等两帧签名相同', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'runtime', locale: 'zh' },
  })

  async function press(label: string) {
    const button = figure
      .findAll('button')
      .find((item) => item.text() === label)

    expect(button, label).toBeDefined()
    await button!.trigger('click')
  }

  const states = () => figure.findAll('output').map((item) => item.text())

  await press('素材失败')
  expect(states()).toEqual(['error', 'error'])
  await press('重试素材')
  expect(states()).toEqual(['loading', 'measuring'])
  await press('素材就绪')
  expect(states()).toEqual(['ready', 'measuring'])
  await press('确认连续两帧')
  expect(states()).toEqual(['ready', 'ready'])
  await press('重新演示')
  expect(states()).toEqual(['error', 'error'])
})

it('悬停架构层预览说明，移开恢复总览，点击后保留选中的层', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'zh' },
  })

  const detail = () => figure.get('[aria-live]').text()
  const layers = figure.findAll('button')

  expect(layers).toHaveLength(3)

  const overview = detail()

  await layers[1].trigger('pointerenter', { pointerType: 'mouse' })
  expect(detail()).toContain('item.title')
  await layers[1].trigger('pointerleave')
  expect(detail()).toBe(overview)
  await layers[2].trigger('click')
  await layers[0].trigger('focus')
  expect(detail()).toContain('templateBinding')
  await layers[0].trigger('blur')
  expect(detail()).toContain('打印副本')
  await layers[2].trigger('click')
  expect(detail()).toBe(overview)
})

it('读屏时可分别读到模板资源和分页器的成功、失败与重试条件', () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'runtime', locale: 'zh' },
  })

  const charts = figure.findAll('[role="img"]')

  expect(charts).toHaveLength(2)
  for (const chart of charts) {
    const title = chart.get('title')
    const description = chart.get('desc')

    expect(chart.attributes('aria-labelledby')).toBe(title.attributes('id'))
    expect(chart.attributes('aria-describedby')).toBe(
      description.attributes('id'),
    )
    expect(description.text()).toContain('→ ready')
    expect(description.text()).toContain('→ error')
  }

  expect(charts[0].get('desc').text()).toContain('重试资源 → loading')
  expect(charts[1].get('desc').text()).toContain('修正后重测 → measuring')
})
