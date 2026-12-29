// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ProductKeyboard from '../product-keyboard/index.vue'

enableAutoUnmount(afterEach)

const html = `<ul>
  <li><a href="/one"><img src="/media/products/enter.png" alt="">One</a></li>
  <li><a href="/two"><img src="/media/products/combos.png" alt="">Two</a></li>
</ul>`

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
