// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it, vi } from 'vitest'
import { bindPanel, present } from '../../factory-yard/presentation'

it('触摸地图或关闭详情时不显示画布焦点框，换回键盘时恢复', () => {
  vi.stubGlobal('matchMedia', () => new EventTarget())

  const style = document.createElement('style')
  const canvas = document.createElement('canvas')
  const close = document.createElement('button')
  const lifetime = new AbortController()

  const source = resolve(import.meta.dirname, '../../factory-yard')

  style.textContent = readFileSync(
    resolve(source, 'style.css'),
    'utf8',
  ).replace("@import './vendor/plate.css';", () =>
    readFileSync(resolve(source, 'vendor/plate.css'), 'utf8'),
  )
  canvas.id = 'view'
  canvas.tabIndex = 0
  close.id = 'cardClose'
  document.head.append(style)
  document.body.append(canvas, close)

  const touch = (element: HTMLElement) =>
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

it('下一站标签被详情卡遮住一部分时收起，移开后恢复站名', () => {
  const stage = document.createElement('div')

  stage.id = 'stage'
  stage.innerHTML = '<div id="tagStop"></div><div id="card"></div>'
  document.body.append(stage)

  const tag = stage.querySelector<HTMLElement>('#tagStop')!
  const card = stage.querySelector<HTMLElement>('#card')!
  let top = 120

  card.getBoundingClientRect = () => new DOMRect(320, top, 240, 180)
  tag.getBoundingClientRect = () => new DOMRect(290, 150, 110, 26)

  const stop = { text: 'next · Warehouse 01', x: 345, y: 182 }

  try {
    present('tagStop', stop)
    expect(tag.hidden || getComputedStyle(tag).visibility === 'hidden').toBe(
      true,
    )
    top = 200
    present('tagStop', stop)
    expect(tag.hidden).toBe(false)
    expect(getComputedStyle(tag).visibility).toBe('visible')
    expect(tag.textContent).toMatch(/Warehouse|仓库/)
  } finally {
    stage.remove()
  }
})
