// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import PrinceLettering from '../prince-lettering/index.vue'

it('标题可读可复制，三个词各有自己的书写笔画', () => {
  const title = mount(PrinceLettering)

  expect(title.text()).toBe('Le Petit Prince')

  const ink = title.get('svg[aria-hidden="true"]')

  for (const word of ['Le', 'Petit', 'Prince']) {
    expect(
      ink.findAll(`[data-word="${word}"] path[pathLength="1"]`).length,
    ).toBeGreaterThan(1)
  }
})
