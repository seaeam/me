// @vitest-environment jsdom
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

it('出发时重新落雪，连续点按只留一场雪', async () => {
  const hat = mount(SantaHat)
  const arrival = hat.find('.snowfall')

  expect(arrival.exists()).toBe(true)
  await hat.get('button').trigger('click')
  await hat.get('button').trigger('click')
  expect(hat.findAll('.snowfall')).toHaveLength(1)
  expect(hat.get('.snowfall').element).not.toBe(arrival.element)
})
