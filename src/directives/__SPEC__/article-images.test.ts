// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { expect, it, onTestFinished } from 'vitest'
import { vArticleImages } from '../article-images'

it('读者能放大文章原图，关闭后回到原链接', async () => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
  })

  const page = mount(
    defineComponent({
      directives: { articleImages: vArticleImages },
      template:
        '<article lang="zh" v-article-images><a href="/image.png"><img src="/image.png" alt="编辑器"></a></article>',
    }),
    { attachTo: document.body },
  )

  const link = page.get('a')

  document.addEventListener('click', (event) => event.preventDefault(), {
    once: true,
  })
  await link.trigger('click')
  expect(page.find('dialog[open]').exists()).toBe(true)
  expect(page.get('dialog img').attributes('alt')).toBe('编辑器')
  await page.get('dialog button').trigger('click')
  expect(page.find('dialog').exists()).toBe(false)
  expect(document.activeElement).toBe(link.element)
  page.unmount()
})
