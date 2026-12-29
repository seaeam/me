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
