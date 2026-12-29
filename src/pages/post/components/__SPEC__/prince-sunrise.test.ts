// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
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
