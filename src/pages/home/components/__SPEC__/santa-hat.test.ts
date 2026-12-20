// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import SantaHat from '../santa-hat/index.vue'

it('缆车初次下山前往字母 m，点按可以往返', async () => {
  const hat = mount(SantaHat)
  const button = hat.get('button')

  expect(button.attributes('aria-label')).toBe('乘缆车回到帽顶')
  await button.trigger('click')
  expect(button.attributes('aria-label')).toBe('乘缆车去字母 m')
  await button.trigger('click')
  expect(button.attributes('aria-label')).toBe('乘缆车回到帽顶')
})

it('缆车换向不重建正在飘落的雪花', async () => {
  const hat = mount(SantaHat)
  const snow = hat.get('.snowfall circle').element

  await hat.get('button').trigger('click')
  expect(hat.get('.snowfall circle').element).toBe(snow)
  await hat.get('button').trigger('click')
  expect(hat.get('.snowfall circle').element).toBe(snow)
})

it.each(['no-preference', 'reduce'])(
  '动效偏好为 %s 时按设置持续匀速落雪或停用',
  (motion) => {
    const source = readFileSync(
      resolve(import.meta.dirname, '../santa-hat/index.vue'),
      'utf8',
    )

    const style = document.createElement('style')

    style.textContent = source
      .split('<style scoped>')[1]
      .split('</style>')[0]
      .replace(
        '(prefers-reduced-motion: no-preference)',
        motion === 'reduce' ? 'print' : 'screen',
      )
    document.head.append(style)

    const hat = mount(SantaHat, { attachTo: document.body })

    try {
      const fall = getComputedStyle(hat.get('.snowfall > *').element).animation

      if (motion === 'reduce') expect(fall).toBe('')
      else expect(fall).toMatch(/linear.*infinite/)
    } finally {
      hat.unmount()
      style.remove()
    }
  },
)
