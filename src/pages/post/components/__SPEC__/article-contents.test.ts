// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import ArticleContents from '../article-contents/index.vue'

const props = {
  label: '文章目录',
  headings: [{ id: 'setup', text: '安装', level: 2 }],
}

it('鼠标进入可预览目录，移出后收起，点击则保持展开', async () => {
  const contents = mount(ArticleContents, { props })
  const button = contents.get('button')

  await button.trigger('pointerenter', { pointerType: 'mouse' })
  expect(button.attributes('aria-expanded')).toBe('true')
  await contents.trigger('pointerleave', { pointerType: 'mouse' })
  expect(button.attributes('aria-expanded')).toBe('false')

  await button.trigger('pointerenter', { pointerType: 'mouse' })
  await button.trigger('click')
  await contents.trigger('pointerleave', { pointerType: 'mouse' })
  expect(button.attributes('aria-expanded')).toBe('true')
})

it('在链接上按 Escape 可关闭目录并将焦点送回目录按钮', async () => {
  const contents = mount(ArticleContents, { props, attachTo: document.body })
  const button = contents.get('button')

  await button.trigger('click')

  const link = contents.get('a')

  link.element.focus()

  await link.trigger('keydown', { key: 'Escape' })

  expect(button.attributes('aria-expanded')).toBe('false')
  expect(document.activeElement).toBe(button.element)
  contents.unmount()
})
