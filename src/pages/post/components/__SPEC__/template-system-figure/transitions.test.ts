// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import TemplateSystemFigure from '../../template-system-figure/index.vue'

function render(kind: 'gallery-bytes' | 'binding-change', motion = true) {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-reduced-motion: no-preference)' && motion,
  }))

  const figure = mount(TemplateSystemFigure, { props: { kind, locale: 'zh' } })

  const press = (label: string) =>
    figure.get(`button[aria-label="${label}"]`).trigger('click')

  const slider = figure.get<HTMLInputElement>('input[type="range"]')

  return { figure, press, slider }
}

afterEach(() => vi.useRealTimers())

it('切换预算时圆环、读数与滑块同步经过中间值，反向切换从当前位置继续', async () => {
  const { figure, press, slider } = render('gallery-bytes')
  const percent = () => parseFloat(figure.get('output b').text())

  await press('原预览图')
  await vi.advanceTimersByTimeAsync(128)

  const forward = percent()

  expect(forward).toBeGreaterThan(19.7)
  expect(forward).toBeLessThan(100)
  expect(
    100 - Number(figure.get('.dial-value').attributes('stroke-dashoffset')),
  ).toBeCloseTo(forward, 1)
  expect(
    (100 * slider.element.valueAsNumber) / Number(slider.element.max),
  ).toBeCloseTo(forward, 1)
  await press('卡片小图')
  expect(percent()).toBe(forward)
  await vi.advanceTimersByTimeAsync(128)
  expect(percent()).toBeLessThan(forward)
  await slider.setValue(347359)
  await vi.advanceTimersByTimeAsync(700)
  expect(slider.element.valueAsNumber).toBe(347359)
  expect(figure.get('.budget-result').text()).toContain('还差 1 B')
  figure.unmount()
})

it('更换视口时原图字节数逐步过渡到新样本', async () => {
  const { figure, press } = render('gallery-bytes')

  const original = () =>
    Number(figure.get('.byte-options strong').text().replace(/\D/g, ''))

  await press('窄屏')
  await vi.advanceTimersByTimeAsync(128)
  expect(original()).toBeGreaterThan(392382)
  expect(original()).toBeLessThan(1765686)
  await vi.advanceTimersByTimeAsync(700)
  expect(original()).toBe(392382)
  expect(figure.get('output b').text()).toBe('23.2%')
  figure.unmount()
})

it('预览和应用模板时分界线平滑往返，手动拖动立即接管', async () => {
  const { figure, press, slider } = render('binding-change')

  const cut = () =>
    parseFloat(
      figure
        .get<HTMLElement>('.comparison')
        .element.style.getPropertyValue('--cut'),
    )

  await press('预览候选')
  await vi.advanceTimersByTimeAsync(128)
  expect(cut()).toBeGreaterThan(57)
  expect(cut()).toBeLessThan(100)
  await vi.advanceTimersByTimeAsync(700)
  expect(cut()).toBe(100)
  await press('应用模板')
  expect(figure.get('dd').text()).toBe('staggered-record@1')
  await vi.advanceTimersByTimeAsync(128)
  expect(cut()).toBeGreaterThan(0)
  expect(cut()).toBeLessThan(100)
  await slider.setValue(67)
  expect(cut()).toBe(67)
  await vi.advanceTimersByTimeAsync(700)
  expect(cut()).toBe(67)
  await press('撤销换版')
  await vi.advanceTimersByTimeAsync(128)
  expect(cut()).toBeGreaterThan(0)
  expect(cut()).toBeLessThan(67)
  await vi.advanceTimersByTimeAsync(700)
  expect(cut()).toBe(0)
  figure.unmount()
})

it('开启减弱动态效果后，预算与版式直接显示目标状态', async () => {
  const meter = render('gallery-bytes', false)
  const proof = render('binding-change', false)

  await meter.press('原预览图')
  await proof.press('预览候选')
  expect(meter.figure.get('output b').text()).toBe('100%')
  expect(proof.slider.element.valueAsNumber).toBe(100)
  meter.figure.unmount()
  proof.figure.unmount()
})
