// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import EngineDiagram from '../engine-diagram/index.vue'

it('选择纸页联动到主栏区间，并保留已耗尽的侧栏', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'page-slices', locale: 'en' },
  })

  const buttons = figure.findAll('button')

  expect(buttons).toHaveLength(3)
  expect(figure.get('[aria-live]').text()).toContain('Check the stock ledger')
  await buttons[1].trigger('click')
  expect(buttons[1].attributes('aria-pressed')).toBe('true')
  expect(figure.get('[aria-live]').text()).toContain('92–186')
  expect(figure.get('[aria-live]').text()).toContain('94')
  expect(figure.get('[aria-live]').text()).toContain(
    'List inventory discrepancies',
  )
  expect(figure.get('[aria-live]').text()).toContain('background')
  await buttons[2].trigger('focus')
  expect(figure.get('[aria-live]').text()).toContain('186–241')
  expect(figure.get('[aria-live]').text()).toContain(
    'Prepare a review checklist',
  )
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

it('模板与正文各经处理后进入解释器，选择节点时突出对应连线', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'zh' },
  })

  const detail = () => figure.get('[aria-live]').text()
  const overview = detail()

  const renderer = figure
    .findAll('button')
    .find((node) => node.text().includes('DeclarativeRenderer'))

  expect(renderer).toBeDefined()

  const connections = () =>
    figure
      .findAll('g[data-highlighted="true"]')
      .map((wire) => wire.get('title').text())

  await renderer!.trigger('pointerenter', { pointerType: 'mouse' })
  expect(detail()).toContain('item.title')
  expect(connections()).toEqual([
    '读取与校验 → DeclarativeRenderer',
    '字段映射 → DeclarativeRenderer',
    'DeclarativeRenderer → 编辑预览',
    'DeclarativeRenderer → 分页与打印',
    'DeclarativeRenderer → 历史与分享',
  ])
  await renderer!.trigger('pointerleave')
  expect(detail()).toBe(overview)

  const projection = figure
    .findAll('button')
    .find((node) => node.text().includes('字段映射'))!

  await projection.trigger('click')
  await renderer!.trigger('focus')
  expect(detail()).toContain('item.title')
  await renderer!.trigger('blur')
  expect(projection.attributes('aria-pressed')).toBe('true')
  expect(detail()).toContain('project_experience/p1/projectName')
  await projection.trigger('click')
  expect(detail()).toBe(overview)
  expect(connections()).toEqual([])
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

it('拖动裁切坐标跨过主栏断点时换到对应的纸页', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'page-slices', locale: 'zh' },
  })

  const scrub = figure.get('input[type=range]')

  await scrub.setValue(185)
  expect(figure.get('[aria-live]').text()).toContain('92–186')
  await scrub.setValue(186)
  expect(figure.get('[aria-live]').text()).toContain('186–241')
})

it('触屏滚页时 WebKit 合成的鼠标进入事件不能改掉已固定的线路', async () => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(hover: none)',
  }))
  try {
    const figure = mount(EngineDiagram, {
      props: { kind: 'architecture', locale: 'zh' },
    })

    const [first, second] = figure.findAll('.map-node')

    await first.trigger('click')

    const detail = figure.get('[aria-live]').text()

    await second.trigger('pointerenter', { pointerType: 'mouse' })
    expect(figure.get('[aria-live]').text()).toBe(detail)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('从概览开始追踪后，可以用方向键走到下一层并回溯', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'zh' },
    attachTo: document.body,
  })

  try {
    const nodes = figure.findAll<HTMLButtonElement>('.map-node')

    nodes[0].element.focus()
    expect(document.activeElement).toBe(nodes[0].element)
    await nodes[0].trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(nodes[2].element)
    expect(figure.get('[aria-live]').text()).toContain('读取与校验')
    await nodes[2].trigger('keydown', { key: 'ArrowRight' })
    expect(document.activeElement).toBe(nodes[3].element)
    await nodes[3].trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(nodes[1].element)
  } finally {
    figure.unmount()
  }
})
