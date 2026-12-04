// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

it('新组件和局部样式都使用透明的原生点按高亮', () => {
  const css = readFileSync('public/styles/touch.css', 'utf8')
  const style = document.createElement('style')
  const controls = document.createElement('section')

  // jsdom 不识别 WebKit 专用属性，用自定义属性验证相同的级联与优先级。
  style.textContent =
    css.replaceAll('-webkit-tap-highlight-color', '--tap-highlight') +
    '.custom-control { --tap-highlight: blue }'
  document.head.append(style)
  document.body.append(controls)
  try {
    controls.innerHTML =
      '<a href="/">链接</a><button class="custom-control">地点</button>' +
      '<details><summary>详情</summary></details><input><canvas tabindex="0"></canvas>'
    for (const control of controls.querySelectorAll('*')) {
      expect(
        getComputedStyle(control).getPropertyValue('--tap-highlight').trim(),
      ).toBe('transparent')
    }
  } finally {
    controls.remove()
    style.remove()
  }
})
