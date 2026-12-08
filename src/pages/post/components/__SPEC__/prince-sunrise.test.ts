// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import PrinceSunrise from '../prince-sunrise/index.vue'

it.each([
  ['zh', '日出'],
  ['en', 'sunrise'],
] as const)(
  '%s 读者可读到粒子场景的说明，页头不嵌入插画',
  (locale, description) => {
    const page = mount(PrinceSunrise, { props: { locale } })

    expect(page.find('[role="img"]')?.attributes('aria-label')).toContain(
      description,
    )
    expect(page.find('img, picture').exists()).toBe(false)
    page.unmount()
  },
)

it('阅读时移动指针或滚动，页头不调度绘制', () => {
  const page = mount(PrinceSunrise, { props: { locale: 'zh' } })
  const frame = vi.spyOn(window, 'requestAnimationFrame')

  try {
    window.dispatchEvent(new Event('pointermove'))
    window.dispatchEvent(new Event('scroll'))
    expect(frame).not.toHaveBeenCalled()
  } finally {
    page.unmount()
    frame.mockRestore()
  }
})

it.each(['zh', 'en'] as const)(
  '%s 页头只显示文章标题和元信息',
  async (locale) => {
    const page = mount(PrinceSunrise, {
      props: { locale },
      slots: { default: '<h1>Le Petit Prince</h1>' },
    })

    await new Promise(requestAnimationFrame)
    expect(page.text()).toBe('Le Petit Prince')
    page.unmount()
  },
)

it('小行星与星环分别排版，窄屏也能维持星球的比例', () => {
  const page = mount(PrinceSunrise, { props: { locale: 'zh' } })
  const art = page.get('[role="img"]')

  for (const palette of ['light', 'dark']) {
    const layers = art
      .findAll(`[data-palette="${palette}"] [data-layer]`)
      .map((layer) => layer.attributes('data-layer'))

    expect(layers).toContain('world')
    expect(layers.indexOf('ring-back')).toBeLessThan(layers.indexOf('world'))
    expect(layers.indexOf('ring-front')).toBeGreaterThan(
      layers.indexOf('world'),
    )
  }

  page.unmount()
})

it('主题按钮触发过渡前，页头已挂载两种配色的画布', () => {
  const page = mount(PrinceSunrise, { props: { locale: 'zh' } })

  expect(
    page
      .findAll('[data-palette]')
      .map((group) => group.attributes('data-palette')),
  ).toEqual(['light', 'dark'])
  page.unmount()
})

it.each([
  ['zh', ['小王子', '双翼飞机', '狐狸', '玫瑰园'], /天文学家|酒鬼|扳道工/],
  [
    'en',
    ['prince', 'biplane', 'fox', 'rose garden'],
    /astronomer|tippler|switchman/,
  ],
] as const)(
  '%s 场景说明与保留的人物和景物一致',
  (locale, subjects, removed) => {
    const page = mount(PrinceSunrise, { props: { locale } })
    const description = page.get('[role="img"]').attributes('aria-label')

    for (const subject of subjects) expect(description).toContain(subject)

    expect(description).not.toMatch(removed)
    expect(page.find('button, [tabindex], [aria-expanded]').exists()).toBe(
      false,
    )
    expect(page.text()).toBe('')
    page.unmount()
  },
)

it('围巾、螺旋桨、耳朵和花草与各自的主体共用位置，笔触单独运动', () => {
  const page = mount(PrinceSunrise, { props: { locale: 'zh' } })

  for (const [group, detail] of [
    ['world', 'scarf'],
    ['plane', 'propeller'],
    ['garden', 'flowers'],
    ['garden', 'ears'],
    ['sun', 'rays'],
  ]) {
    expect(
      page.findAll(`[data-group="${group}"] canvas[data-layer="${detail}"]`),
    ).toHaveLength(2)
  }

  page.unmount()
})

it('星带只保留原有星尘，云海从地平线连到前景，飞鸟有独立翼姿', () => {
  const page = mount(PrinceSunrise, { props: { locale: 'zh' } })

  for (const palette of page.findAll('[data-palette]')) {
    expect(palette.find('[data-group="stars"] .prince-glint').exists()).toBe(
      true,
    )
    expect(palette.find('.prince-comet').exists()).toBe(false)
    expect(palette.find('.prince-starband [data-layer=river]').exists()).toBe(
      true,
    )

    const groups = palette
      .findAll('[data-group]')
      .map((g) => g.attributes('data-group'))

    expect(groups.indexOf('sunbeams')).toBeGreaterThan(
      groups.indexOf('cloud-sea'),
    )
    expect(groups).toContain('cloud-sea')
    expect(groups).not.toContain('mist')
    expect(groups).not.toContain('near-clouds')
    expect(
      palette.find('[data-group="birds"] .prince-flight-strip').exists(),
    ).toBe(true)
  }

  expect(page.find('.prince-splash, .prince-ink-spray').exists()).toBe(false)
  page.unmount()
})
