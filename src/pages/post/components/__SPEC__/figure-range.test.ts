// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import FigureRange from '../figure-range.vue'

it('纵向触摸和取消操作都不会改变读数，水平移动立即更新', async () => {
  const wrapper = mount(FigureRange, {
    props: { modelValue: 20, max: 100, full: true, label: '预算' },
  })

  const surface = wrapper.get('.range-touch')

  surface.element.getBoundingClientRect = () =>
    ({ left: 0, width: 100 }) as DOMRect

  const point = (name: string, x: number, y: number) =>
    surface.trigger(name, { pointerId: 1, clientX: x, clientY: y, button: 0 })

  await point('pointerdown', 80, 20)
  await point('pointermove', 81, 48)
  await point('pointerup', 81, 49)
  await point('pointerdown', 76, 10)
  await point('pointercancel', 76, 10)
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  await point('pointerdown', 30, 10)
  await point('pointermove', 86, 11)
  await point('pointermove', 12, 11)
  expect(wrapper.emitted('update:modelValue')).toEqual([[86], [12]])
})

it('轻点调节后仍可直接用键盘微调同一根滑杆', async () => {
  const wrapper = mount(FigureRange, {
    props: { modelValue: 20, max: 100, label: '预算' },
    attachTo: document.body,
  })

  try {
    const surface = wrapper.get('.range-touch')

    surface.element.getBoundingClientRect = () =>
      ({ left: 0, width: 116 }) as DOMRect

    const point = { pointerId: 4, clientX: 57, clientY: 10, button: 0 }

    await surface.trigger('pointerdown', point)
    await surface.trigger('pointerup', point)
    expect(wrapper.emitted('update:modelValue')).toEqual([[49]])
    expect(document.activeElement).toBe(wrapper.get('input').element)
  } finally {
    wrapper.unmount()
  }
})
