// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ProductKeyboard from '../product-keyboard/index.vue'

enableAutoUnmount(afterEach)

const html =
  '<ul><li><a href="/one">One</a></li><li><a href="/two">Two</a></li></ul>'

async function openKeyboard() {
  const board = mount(ProductKeyboard, {
    props: { html },
    attachTo: document.body,
  })

  await nextTick()

  return board
}

function keydown(init: KeyboardEventInit = {}, target: EventTarget = window) {
  const event = new KeyboardEvent('keydown', {
    key: 's',
    bubbles: true,
    cancelable: true,
    ...init,
  })

  target.dispatchEvent(event)

  return event
}

let reportVisibility: (visible: boolean) => void
let motion: EventTarget & { matches: boolean }

beforeEach(() => {
  vi.useFakeTimers()
  motion = Object.assign(new EventTarget(), { matches: false })
  vi.stubGlobal('matchMedia', () => motion)
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
        reportVisibility = (visible) => notify([{ isIntersecting: visible }])
      }
      observe() {
        reportVisibility(true)
      }
      disconnect() {}
    },
  )
})
afterEach(() => {
  vi.useRealTimers()
})

it('每次进入都随机分配落位顺序和间隔，首尾相隔 800 毫秒', async () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0)

  async function landingDelays() {
    const board = await openKeyboard()

    return board
      .findAll<HTMLElement>('a, button')
      .map((cap) =>
        parseFloat(cap.element.style.getPropertyValue('--seat-lag')),
      )
  }

  const first = await landingDelays()

  random.mockReturnValue(0.9999)

  const second = await landingDelays()

  for (const run of [first, second]) {
    const sorted = [...run].sort((a, b) => a - b)

    expect(sorted[0]).toBe(0)
    expect(sorted.at(-1)).toBe(300)

    const spacing = 300 / (sorted.length - 1)

    sorted.slice(1).forEach((time, i) => {
      const gap = time - sorted[i]

      expect(gap).toBeGreaterThanOrEqual(Math.floor(spacing / 2))
      expect(gap).toBeLessThanOrEqual(Math.ceil(spacing * 1.5))
    })
  }

  expect(first.indexOf(Math.min(...first))).not.toBe(
    second.indexOf(Math.min(...second)),
  )
  expect([...first].sort((a, b) => a - b)).not.toEqual(
    [...second].sort((a, b) => a - b),
  )
})

it('待机每次间隔 2 到 3 秒，从产品键和装饰键中换一个轻敲', async () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.9999)
  const board = await openKeyboard()
  const pressed = () => board.findAll('.is-pressed')

  await vi.advanceTimersByTimeAsync(2998)
  expect(pressed()).toHaveLength(0)
  random.mockReturnValueOnce(0.9999).mockReturnValue(0)
  await vi.advanceTimersByTimeAsync(1)
  expect(pressed().map((key) => key.element)).toEqual([
    board.get('.code-key').element,
  ])

  await vi.advanceTimersByTimeAsync(220)
  expect(pressed()).toHaveLength(0)
  await vi.advanceTimersByTimeAsync(1779)
  expect(pressed()).toHaveLength(0)
  await vi.advanceTimersByTimeAsync(1)
  expect(pressed().map((key) => key.element)).toEqual([board.get('a').element])
})

it('实体键每次按下有一半机会轻敲，不触发点击、抢焦点或拦截按键', async () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5)
  const board = await openKeyboard()
  const click = vi.fn()
  const input = document.createElement('input')

  board.element.addEventListener('click', click)
  board.element.after(input)
  input.focus()

  try {
    keydown({}, input)
    expect(board.find('.is-pressed').exists()).toBe(false)
    random.mockReturnValueOnce(0.4999).mockReturnValue(0)

    const event = keydown({ key: 'k', ctrlKey: true }, input)

    expect(board.get('a').classes()).toContain('is-pressed')
    expect(click).not.toHaveBeenCalled()
    expect(event.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(input)
    await vi.advanceTimersByTimeAsync(220)
    expect(board.find('.is-pressed').exists()).toBe(false)

    keydown({ repeat: true })
    expect(board.find('.is-pressed').exists()).toBe(false)
  } finally {
    input.remove()
  }
})

it('悬停产品键和装饰键时保持原来的边框和键程', async () => {
  const board = await openKeyboard()
  const style = document.createElement('style')

  style.textContent = readFileSync(
    resolve(import.meta.dirname, '../product-keyboard/style.css'),
    'utf8',
  )
  document.head.append(style)

  try {
    // jsdom 没有鼠标设备，将悬停媒体规则应用到指定的测试键帽。
    const sheet = style.sheet!

    for (const rule of [...sheet.cssRules]) {
      if (
        rule instanceof CSSMediaRule &&
        rule.conditionText === '(hover: hover)'
      ) {
        for (const child of [...rule.cssRules]) {
          sheet.insertRule(
            child.cssText.replaceAll(':hover', '[data-hover]'),
            sheet.cssRules.length,
          )
        }
      }
    }

    for (const key of board.findAll('a, button')) {
      const appearance = () => {
        const s = getComputedStyle(key.element)

        return [
          s.getPropertyValue('--key-edge'),
          s.getPropertyValue('--travel'),
          s.borderWidth,
        ]
      }

      const idle = appearance()

      key.element.setAttribute('data-hover', '')
      expect(appearance()).toEqual(idle)
    }
  } finally {
    style.remove()
  }
})

it('手机点按产品键或装饰键时使用透明的系统高亮', async () => {
  const board = await openKeyboard()
  const style = document.createElement('style')

  // jsdom 会丢弃触屏专用属性，用自定义属性读取同一条规则的级联结果。
  style.textContent = readFileSync(
    resolve(import.meta.dirname, '../product-keyboard/style.css'),
    'utf8',
  ).replaceAll('-webkit-tap-highlight-color:', '--tap-highlight:')
  document.head.append(style)

  try {
    for (const key of board.findAll('a, button')) {
      expect(
        getComputedStyle(key.element)
          .getPropertyValue('--tap-highlight')
          .trim(),
      ).toBe('transparent')
    }
  } finally {
    style.remove()
  }
})

it('逐个点击装饰键只按下对应的键帽，松开后回弹', async () => {
  const board = await openKeyboard()
  const keys = board.findAll('.decoration-key')
  const linkClick = vi.fn()

  board
    .findAll('a')
    .forEach((link) => link.element.addEventListener('click', linkClick))

  for (const key of keys) {
    await key.trigger('click')
    expect(board.findAll('.is-pressed').map((cap) => cap.element)).toEqual([
      key.element,
    ])
    await vi.advanceTimersByTimeAsync(220)
    expect(board.find('.is-pressed').exists()).toBe(false)
  }

  expect(linkClick).not.toHaveBeenCalled()
})

it.each(['Enter', ' '])('用 %s 激活装饰键时只反馈当前键', async (key) => {
  vi.spyOn(Math, 'random').mockReturnValue(0)

  const board = await openKeyboard()
  const cap = board.get('.code-key')

  const event = keydown({ key }, cap.element)

  expect(event.defaultPrevented).toBe(false)
  expect(board.find('.is-pressed').exists()).toBe(false)
  await cap.trigger('click')
  expect(board.get('.is-pressed').element).toBe(cap.element)
})

it('连续敲键只按住最后一颗，组件卸载后停止响应实体键', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0)

  const board = await openKeyboard()

  keydown()

  const first = board.get('.is-pressed').element

  keydown()
  expect(board.findAll('.is-pressed')).toHaveLength(1)
  expect(board.get('.is-pressed').element).not.toBe(first)

  const panel = board.element

  board.unmount()
  keydown()
  expect(panel.querySelector('.is-pressed')).toBeNull()
  expect(vi.getTimerCount()).toBe(0)
})

it.each(['移出视口', '系统减少动效', '切到后台'])(
  '%s 时立即松开，暂停两种动效直至恢复',
  async (reason) => {
    vi.spyOn(Math, 'random').mockReturnValue(0)

    const board = await openKeyboard()

    const update = async (pause: boolean) => {
      switch (reason) {
        case '移出视口':
          reportVisibility(!pause)
          break
        case '系统减少动效':
          motion.matches = pause
          motion.dispatchEvent(new Event('change'))
          break
        case '切到后台':
          vi.spyOn(document, 'hidden', 'get').mockReturnValue(pause)
          document.dispatchEvent(new Event('visibilitychange'))
          break
      }
      await nextTick()
    }

    await vi.advanceTimersByTimeAsync(2000)
    expect(board.find('.is-pressed').exists()).toBe(true)
    await update(true)
    keydown()
    expect(board.find('.is-pressed').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(2000)
    expect(board.find('.is-pressed').exists()).toBe(false)
    await update(false)
    await vi.advanceTimersByTimeAsync(1999)
    expect(board.find('.is-pressed').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(board.find('.is-pressed').exists()).toBe(true)
  },
)

it.each(['pointerenter', 'focusin'])(
  '%s 时暂停待机轻敲，实体键仍可联动',
  async (event) => {
    vi.spyOn(Math, 'random').mockReturnValue(0)

    const board = await openKeyboard()
    const target = event === 'focusin' ? board.get('a') : board

    await target.trigger(event)
    await vi.advanceTimersByTimeAsync(2000)
    expect(board.find('.is-pressed').exists()).toBe(false)
    keydown()
    expect(board.find('.is-pressed').exists()).toBe(true)
    await target.trigger(event === 'focusin' ? 'focusout' : 'pointerleave')
    await vi.advanceTimersByTimeAsync(2000)
    expect(board.find('.is-pressed').exists()).toBe(true)
  },
)

it.each(['a', '.signature-key'])(
  '快速点按 %s 从接触开始下沉，松手不再重复压下',
  async (selector) => {
    const board = await openKeyboard()
    const cap = board.get(selector)

    cap.element.addEventListener('click', (event) => event.preventDefault())

    await cap.trigger('pointerdown', { button: 0 })
    expect(cap.classes()).toContain('is-pressed')
    await cap.trigger('focusin')
    await cap.trigger('pointerup')
    await cap.trigger('click', { detail: 1 })
    await vi.advanceTimersByTimeAsync(135)
    expect(cap.classes()).toContain('is-pressed')
    await vi.advanceTimersByTimeAsync(75)
    expect(cap.classes()).not.toContain('is-pressed')

    await cap.trigger('pointerdown', { button: 0 })
    await cap.trigger('pointercancel')
    expect(cap.classes()).not.toContain('is-pressed')
  },
)
