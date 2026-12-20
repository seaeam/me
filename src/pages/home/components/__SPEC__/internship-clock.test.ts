// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import InternshipClock from '../internship-clock/index.vue'

it('点按切换实习天数与累计小时', async () => {
  const clock = mount(InternshipClock, {
    props: { seconds: 136 * 86_400 + 21 * 3600 + 7 * 60 + 3 },
  })

  const button = clock.get('button')

  expect(button.attributes('aria-label')).toContain('实习第 137 天')
  await button.trigger('click')
  expect(button.attributes('aria-label')).toContain('3285 小时 07 分 03 秒')
  await button.trigger('click')
  expect(button.attributes('aria-label')).toContain('实习第 137 天')
})

it('点阵跨天进位，切换后保留原来的点并逐秒更新', async () => {
  const clock = mount(InternshipClock, { props: { seconds: 86_399 } })
  const face = () => clock.find('svg title').text()

  expect(clock.findAll('circle').length).toBeGreaterThan(60)
  expect(face()).toBe('DAY 1')

  const first = clock.get('circle').element

  await clock.setProps({ seconds: 86_400 })
  expect(face()).toBe('DAY 2')
  await clock.get('button').trigger('click')
  expect(face()).toBe('24h 00m 00s')
  expect(clock.get('circle').element).toBe(first)
  await clock.setProps({ seconds: 86_401 })
  expect(face()).toBe('24h 00m 01s')
})

it.each([
  [0, 0],
  [24 * 60 - 1, 0],
  [24 * 60, 1],
  [12 * 3600, 30],
  [18 * 3600, 45],
  [86_399, 59],
  [86_400, 0],
])('当天过去 %i 秒时，波浪从左向右点亮 %i 颗', (seconds, count) => {
  const clock = mount(InternshipClock, {
    props: { seconds: 26 * 86_400 + seconds },
  })

  const wave = clock.findAll('.wave')

  expect(wave).toHaveLength(60)
  expect(wave.map((dot) => dot.classes('lit'))).toEqual(
    wave.map((_, index) => index < count),
  )
})

it('秒数位的点数改变时，单位 s 留在原地', async () => {
  const clock = mount(InternshipClock, { props: { seconds: 10 } })

  await clock.get('button').trigger('click')

  const suffix = () => clock.findAll('circle.muted').at(-1)!.element
  const dot = suffix()

  await clock.setProps({ seconds: 11 })
  expect(suffix()).toBe(dot)
})

it('每颗点在对应的 24 分钟内逐渐变亮，最后一颗也参与计时', () => {
  const clock = mount(InternshipClock, { props: { seconds: 86_400 - 12 * 60 } })
  const last = clock.findAll<SVGElement>('.wave').at(-1)!

  expect(last.element.style.getPropertyValue('--progress')).toBe('0.5')
})

it('悬停与读屏可查今天已过的时分，展开后只读累计时长', async () => {
  const clock = mount(InternshipClock, {
    props: { seconds: 42 * 3600 + 15 * 60 },
  })

  const button = clock.get('button')

  expect(button.attributes('title')).toBe(
    '今天已过 18 小时 15 分钟（北京时间）',
  )
  expect(button.attributes('aria-label')).toContain('今天已过 18 小时 15 分钟')
  await button.trigger('click')
  expect(button.attributes('title')).toBeUndefined()
  expect(button.attributes('aria-label')).toContain(
    '已实习 42 小时 15 分 00 秒',
  )
})
