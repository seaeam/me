// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { bindPanel } from '../presentation'

it('触摸地图或关闭详情时不显示画布焦点框，换回键盘时恢复', () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())

  const style = document.createElement('style')
  const canvas = document.createElement('canvas')
  const close = document.createElement('button')
  const lifetime = new AbortController()

  style.textContent = readFileSync('factory-yard/style.css', 'utf8').replace(
    "@import '../vendor/factory-yard/plate.css';",
    () => readFileSync('vendor/factory-yard/plate.css', 'utf8'),
  )
  canvas.id = 'view'
  canvas.tabIndex = 0
  close.id = 'cardClose'
  document.head.append(style)
  document.body.append(canvas, close)

  const touch = (element) =>
    element.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        pointerType: 'touch',
      }),
    )

  const outline = () => getComputedStyle(canvas).outline

  try {
    bindPanel(vi.fn(), lifetime.signal)
    canvas.focus()
    expect(outline()).toContain('solid')
    touch(canvas)
    expect(outline()).toBe('none')
    canvas.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
    )
    expect(outline()).toContain('solid')
    close.focus()
    touch(close)
    close.click()
    expect(document.activeElement).toBe(canvas)
    expect(outline()).toBe('none')
  } finally {
    lifetime.abort()
    canvas.remove()
    close.remove()
    style.remove()
  }
})
