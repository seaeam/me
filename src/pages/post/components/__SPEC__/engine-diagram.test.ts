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

it.each(['architecture', 'collaboration-architecture'] as const)(
  '%s 的箭头沿图中流向进入目标，窄屏也保持尺寸',
  (kind) => {
    const figure = mount(EngineDiagram, { props: { kind, locale: 'zh' } })
    const edges = figure.findAll('g[role="img"]')

    expect(edges.length).toBeGreaterThan(0)

    for (const edge of edges) {
      const tip = edge.find('use')

      expect(tip.exists(), edge.get('title').text()).toBe(true)

      const glyph = figure.get(tip.attributes('href')!)

      expect(glyph.element.tagName).toBe('path')
      expect(glyph.attributes('d')).toMatch(/z$/i)
      expect(tip.element.ownerSVGElement?.hasAttribute('viewBox')).toBe(false)

      const route = edge.get('svg[viewBox] path').attributes('d')!
      const coordinates = route.match(/[\d.]+/g)!.map(Number)
      const targetX = Number.parseFloat(tip.attributes('x')!) * 6

      const targetY = Number.parseFloat(tip.attributes('y')!) * 5

      if (kind === 'collaboration-architecture') {
        expect(route).toMatch(/H[\d.]+$/)
        expect(coordinates.at(-1)).toBeCloseTo(targetX)
        expect(coordinates.at(-2)).toBeCloseTo(targetY)
      } else {
        expect(route).toMatch(/V[\d.]+$/)
        expect(coordinates.at(-1)).toBeCloseTo(targetY)
        expect(coordinates.at(-3)).toBeCloseTo(targetX)
      }
    }
  },
)

it.each([
  ['zh', '停止导出', '逐栏校验通过'],
  ['en', 'Export stops', 'Region checks pass'],
] as const)(
  '%s 打印页底对照标出正文底线、可用高度和余量',
  async (locale, stop, pass) => {
    const figure = mount(EngineDiagram, {
      props: { kind: 'print-sequence', locale },
    })

    const [border, inset] = figure.findAll('.figure-controls button')
    const metrics = () => figure.findAll('dl dd').map((metric) => metric.text())
    const result = () => figure.get('[role="status"]').text()

    expect(metrics()).toEqual(['1097.55 px', '1096.52 px'])
    expect(result()).toContain('1.03 px')
    expect(result()).toContain(stop)
    expect(result()).not.toContain('print()')
    await inset.trigger('click')
    expect(inset.attributes('aria-pressed')).toBe('true')
    expect(metrics()).toEqual(['1097.55 px', '1098.52 px'])
    expect(result()).toContain('0.97 px')
    expect(result()).toContain(pass)
    expect(result()).toContain('print()')
    await border.trigger('click')
    expect(border.attributes('aria-pressed')).toBe('true')
    expect(result()).toContain(stop)
  },
)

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

it('改变打印边框厚度会重算可用高度和溢出量', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'print-sequence', locale: 'zh' },
  })

  await figure.get('input[type=range]').setValue(0.5)
  expect(figure.get('[role=status]').text()).toContain('0.03 px')
})

it('可以把失败场景倒回到重试时点', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'runtime', locale: 'zh' },
  })

  await figure.get('.figure-controls button:nth-child(2)').trigger('click')

  const tape = figure.get('input[type=range]')

  await tape.setValue(3)
  expect(figure.findAll('output').map((o) => o.text())).toEqual([
    'ready',
    'ready',
  ])
  await tape.setValue(1)
  expect(figure.findAll('output').map((o) => o.text())).toEqual([
    'loading',
    'measuring',
  ])
})

it('可以从解释器沿输入线路追溯字段映射', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'en' },
  })

  await figure
    .findAll('.map-node')
    .find((b) => b.text().includes('DeclarativeRenderer'))!
    .trigger('click')
  await figure
    .get('button[aria-label="Input · Field projection"]')
    .trigger('click')
  expect(figure.get('[aria-live]').text()).toContain(
    'project_experience/p1/projectName',
  )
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

it('用键盘沿输入线路跳转后，焦点跟随到目标节点', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'en' },
    attachTo: document.body,
  })

  try {
    await figure
      .findAll('.map-node')
      .find((b) => b.text().includes('DeclarativeRenderer'))!
      .trigger('click')

    const jump = figure.get<HTMLButtonElement>(
      'button[aria-label="Input · Field projection"]',
    )

    jump.element.focus()
    await jump.trigger('click', { detail: 0 })
    expect(document.activeElement).toBe(
      figure.get('.map-node[aria-pressed=true]').element,
    )
  } finally {
    figure.unmount()
  }
})

it('原稿上的取样尺跨入第二页时，纸面尺从本栏的起点重新计数', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'page-slices', locale: 'zh' },
  })

  await figure.get('input[type=range]').setValue(102)
  expect(figure.get('[aria-label="本页取样位置"]').text()).toBe('10 / 100')
  await figure.findAll('button')[2].trigger('click')
  expect(figure.get('[aria-label="本页取样位置"]').text()).toBe('0 / 100')
})

it('点击特定事件即可在同一采样帧检查两条状态线', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'runtime', locale: 'en' },
  })

  await figure.get('button[aria-label="Sample layout"]').trigger('click')
  expect(figure.findAll('output').map((item) => item.text())).toEqual([
    'ready',
    'measuring',
  ])
})

it('在打印图上试用能容纳最后一行的最宽边框', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'print-sequence', locale: 'zh' },
  })

  await figure.get('button[aria-label="试用最宽可用边框"]').trigger('click')
  expect(figure.get<HTMLInputElement>('input[type=range]').element.value).toBe(
    '0.48',
  )
  expect(figure.get('[role=status]').text()).toContain('0.01 px')
})

it('从概览开始追踪后，可以用方向键走到下一层并回溯', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'zh' },
    attachTo: document.body,
  })

  try {
    await figure
      .get('button[aria-label="从已发布资源开始追踪"]')
      .trigger('click', { detail: 0 })

    const nodes = figure.findAll('.map-node')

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

it('图例和图面指向同一节点，返回索引后可继续选择另一条支路', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'collaboration-architecture', locale: 'zh' },
    attachTo: document.body,
  })

  try {
    await figure
      .get('button[aria-label="定位到会话频道"]')
      .trigger('click', { detail: 0 })

    const pin = figure.get('.map-node[aria-pressed=true]')

    expect(pin.text()).toContain('会话频道')
    expect(document.activeElement).toBe(pin.element)
    expect(figure.get('[aria-live]').text()).toContain('yjs-update')
    await figure
      .get('button[aria-label="返回节点索引"]')
      .trigger('click', { detail: 0 })
    expect(figure.find('.map-node[aria-pressed=true]').exists()).toBe(false)
    expect(document.activeElement?.getAttribute('aria-label')).toBe(
      '定位到会话频道',
    )
  } finally {
    figure.unmount()
  }
})

it('沿输入回溯时按访问顺序显示经过的节点，离开线路后清除', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'en' },
  })

  await figure.get('button[aria-label="DeclarativeRenderer"]').trigger('click')
  await figure
    .get('button[aria-label="Input · Field projection"]')
    .trigger('click')

  const route = figure.get('[aria-label="Last connection"]')

  expect(route.text()).toContain('DeclarativeRenderer → Field projection')
  await figure.get('button[aria-label="Back to node index"]').trigger('click')
  expect(figure.find('[aria-label="Last connection"]').exists()).toBe(false)
})

it('在校样台切换打印与编辑输出时同步检查对应的节点', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'architecture', locale: 'zh' },
  })

  await figure.get('button[aria-label="查看打印校样"]').trigger('click')
  expect(figure.find('[role="img"][aria-label="打印校样"]').exists()).toBe(true)
  expect(
    figure.get('.map-node[aria-pressed=true]').attributes('aria-label'),
  ).toBe('分页与打印')
  await figure.get('button[aria-label="查看编辑校样"]').trigger('click')
  expect(figure.find('[role="img"][aria-label="编辑校样"]').exists()).toBe(true)
  expect(
    figure.get('.map-node[aria-pressed=true]').attributes('aria-label'),
  ).toBe('编辑预览')
})

it('从两个编辑入口分别追踪整条传输路径，包括延迟的 HTML 镜像', async () => {
  const figure = mount(EngineDiagram, {
    props: { kind: 'collaboration-architecture', locale: 'zh' },
  })

  const path = () =>
    figure
      .findAll('g[data-transmitting=true]')
      .map((item) => item.get('title').text())

  await figure.get('button[aria-label="追踪项目名修改"]').trigger('click')
  expect(path()).toHaveLength(5)
  expect(path()).toContain('私有收件箱 → 对端表单')
  expect(path()).not.toContain('会话频道 → 对端编辑器')

  await figure.get('button[aria-label="追踪加粗修改"]').trigger('click')
  expect(path()).toHaveLength(8)
  expect(path()).toContain('项目介绍 → 表单文档 · HTML · 300 ms')
  expect(path()).toContain('会话频道 → 对端编辑器')
})
