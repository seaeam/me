// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { followPointer } from '../../prince-sunrise/motion'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function sunrise() {
  const stage = document.createElement('header')
  const art = document.createElement('div')

  stage.append(art)

  const preference = Object.assign(new EventTarget(), { matches: false })

  vi.stubGlobal('matchMedia', () => preference)

  let observe: (entries: { isIntersecting: boolean }[]) => void = () => {}
  const disconnect = vi.fn()

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof observe) {
        observe = cb
      }
      observe() {}
      disconnect = disconnect
    },
  )
  vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(10, 30, 400, 200),
  )

  const stop = followPointer(art)

  const move = (type: string, x = 410, y = 230) =>
    stage.dispatchEvent(
      Object.assign(new Event('pointermove'), {
        pointerType: type,
        clientX: x,
        clientY: y,
      }),
    )

  const x = () => parseFloat(art.style.getPropertyValue('--look-x')) || 0

  return {
    stage,
    art,
    preference,
    move,
    stop,
    x,
    visible: (show: boolean) => observe([{ isIntersecting: show }]),
    disconnect,
  }
}

it('鼠标按页头坐标分层偏移，离开后回到原位，触屏滑动保留原构图', () => {
  const s = sunrise()

  s.move('touch')
  expect(s.x()).toBe(0)
  s.move('mouse')
  expect(s.x()).toBeLessThan(0)
  s.move('mouse', 10, 30)
  expect(s.x()).toBeGreaterThan(0)
  s.stage.dispatchEvent(new Event('pointerleave'))
  expect(s.x()).toBe(0)
  s.stop()
  s.move('mouse')
  expect(s.x()).toBe(0)
  expect(s.disconnect).toHaveBeenCalledOnce()
})

it('页头离开视口或读者开启减少动态时复位，返回后可继续联动', () => {
  const s = sunrise()

  s.move('mouse')
  s.visible(false)
  expect(s.art.hasAttribute('data-paused')).toBe(true)
  s.move('mouse')
  expect(s.x()).toBe(0)
  s.visible(true)
  expect(s.art.hasAttribute('data-paused')).toBe(false)
  s.move('mouse')
  expect(s.x()).toBeLessThan(0)
  s.preference.matches = true
  s.preference.dispatchEvent(new Event('change'))
  s.move('mouse')
  expect(s.x()).toBe(0)
  s.preference.matches = false
  s.preference.dispatchEvent(new Event('change'))
  expect(s.art.hasAttribute('data-skip-intro')).toBe(true)
  s.stop()
})

it('越过纸页暂停云层着色器，倒回书页后恢复，不影响星空', async () => {
  const { observeClouds } = await import('../../prince-sunrise/motion')
  const s = sunrise()
  const select = vi.fn()
  const stop = observeClouds(s.art, select)

  expect(select).toHaveBeenLastCalledWith('light')
  s.art.toggleAttribute('data-cloud-rest', true)
  await Promise.resolve()
  expect(select).toHaveBeenLastCalledWith(null)
  expect(s.art.hasAttribute('data-paused')).toBe(false)
  s.art.toggleAttribute('data-cloud-rest', false)
  await Promise.resolve()
  expect(select).toHaveBeenLastCalledWith('light')
  stop()
  s.stop()
})
