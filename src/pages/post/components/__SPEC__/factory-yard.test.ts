// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { createSSRApp, nextTick } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { expect, it } from 'vitest'
import FactoryYard from '../factory-yard/index.vue'

it.each(['zh', 'en'] as const)(
  '%s 静态正文保留地图位置和独立入口，挂载后才请求地图文档',
  async (locale) => {
    const source = '/factory-yard/?lang=' + locale
    const markup = document.createElement('template')

    markup.innerHTML = await renderToString(
      createSSRApp(FactoryYard, { locale }),
    )

    const frame = markup.content.querySelector('iframe')!

    expect(frame.getAttribute('loading')).toBe('lazy')
    expect(frame.title).toContain('Factory Yard')
    expect(
      markup.content.querySelector('a[target="_blank"]')?.getAttribute('href'),
    ).toBe(source)
    expect(frame.hasAttribute('src')).toBe(false)

    const view = mount(FactoryYard, { props: { locale } })
    const placeholder = view.get('iframe').element

    await nextTick()
    expect(view.get('iframe').element).toBe(placeholder)
    expect(placeholder.getAttribute('src')).toBe(source)
    view.unmount()
  },
)
