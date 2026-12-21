// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import SantaHat from '../santa-hat/index.vue'

it.each(['帽子', '山村'])(
  '%s先加载时等另一张图就绪再一起入场',
  async (first) => {
    const hat = mount(SantaHat, { attachTo: document.body })
    const peak = hat.get('image[href*="peak"]')
    const village = hat.get('image[href*="village"]')
    const [one, two] = first === '帽子' ? [peak, village] : [village, peak]

    expect(hat.isVisible()).toBe(false)
    await one.trigger('load')
    expect(hat.isVisible()).toBe(false)
    await two.trigger('load')
    expect(hat.isVisible()).toBe(true)
    hat.unmount()
  },
)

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
  '动效偏好为 %s 时按设置分步搭起雪景和持续落雪',
  async (motion) => {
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
      for (const image of hat.findAll('image')) await image.trigger('load')

      const scene = hat.get('button > svg')

      const parts = [
        scene.get('.peak'),
        ...scene.findAll('.drifts path'),
        ...scene.findAll('.fir'),
        scene.get('.tower'),
        scene.get('.cable'),
        scene.get('.carrier'),
      ].map((part) => getComputedStyle(part.element))

      const fall = getComputedStyle(hat.get('.snowfall > *').element).animation

      expect(getComputedStyle(scene.element).animation).toBe('')
      expect(parts).toHaveLength(9)

      if (motion === 'reduce') {
        for (const part of parts) expect(part.animation).toBe('')

        expect(fall).toBe('')
      } else {
        expect(getComputedStyle(scene.element).overflow).toBe('visible')

        let previous = -1

        for (const part of parts) {
          const delay = parseFloat(part.animationDelay)

          expect(part.animation).toContain('backwards')
          expect(delay).toBeGreaterThan(previous)
          previous = delay
        }

        expect(fall).toMatch(/linear.*infinite/)

        const carrier = scene.get('.carrier').element

        expect(parseFloat(getComputedStyle(carrier).transitionDelay)).toBe(
          previous,
        )
        await hat.trigger('click')
        expect(getComputedStyle(carrier).transitionDelay).toBe('')
      }
    } finally {
      hat.unmount()
      style.remove()
    }
  },
)
