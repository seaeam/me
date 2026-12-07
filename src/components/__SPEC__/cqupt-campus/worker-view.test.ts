// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import Campus from '@/components/cqupt-campus/index.vue'

afterEach(() => {
  Reflect.deleteProperty(
    HTMLCanvasElement.prototype,
    'transferControlToOffscreen',
  )
  vi.doUnmock('@/components/cqupt-campus/renderer/view')
  vi.unstubAllGlobals()
})

function touchBrowser() {
  const messages = new EventTarget()
  const send = vi.fn()
  const stop = vi.fn()
  const transfer = vi.fn(() => ({}))

  class WorkerStub {
    addEventListener = messages.addEventListener.bind(messages)
    postMessage = send
    terminate = stop
  }

  vi.stubGlobal('Worker', WorkerStub)
  vi.stubGlobal('matchMedia', () => new EventTarget())
  vi.stubGlobal('navigator', { maxTouchPoints: 5 })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  Object.defineProperty(
    HTMLCanvasElement.prototype,
    'transferControlToOffscreen',
    {
      configurable: true,
      value: transfer,
    },
  )
  vi.stubGlobal('fetch', async (url: string) => ({
    ok: true,
    json: async () => JSON.parse(readFileSync('public' + url, 'utf8')),
  }))

  return {
    send,
    stop,
    transfer,
    notify: (data: object) =>
      messages.dispatchEvent(new MessageEvent('message', { data })),
  }
}

it('触屏地图把两个画布交给后台，转发连续拖动并在离开时释放场景', async () => {
  const { transfer, send, stop } = touchBrowser()
  const page = mount(Campus)

  try {
    await vi.waitFor(() => expect(transfer).toHaveBeenCalledTimes(2))
    expect(send.mock.calls[0][1]).toHaveLength(2)

    const viewport = page.get('.campus-viewport').element

    for (const x of [16, 32, 64])
      viewport.dispatchEvent(
        new PointerEvent('pointermove', {
          pointerId: 3,
          pointerType: 'touch',
          isPrimary: true,
          clientX: x,
        }),
      )

    expect(
      send.mock.calls
        .filter(([m]) => m.type === 'input')
        .map(([m]) => m.event.clientX),
    ).toEqual([16, 32, 64])
  } finally {
    page.unmount()
  }

  expect(stop).toHaveBeenCalledOnce()
})

it('后台绘图不可用时，以新画布打开同一张校园地图', async () => {
  const { transfer, stop, notify } = touchBrowser()
  const mountCampus = vi.fn(() => ({ dispose() {} }))

  vi.doMock('@/components/cqupt-campus/renderer/view', () => ({ mountCampus }))

  const page = mount(Campus)
  const original = page.get('#view').element

  try {
    await vi.waitFor(() => expect(transfer).toHaveBeenCalledTimes(2))
    notify({ type: 'error', message: 'Worker WebGL unavailable' })
    await vi.waitFor(() => expect(mountCampus).toHaveBeenCalledOnce())
    expect(mountCampus.mock.calls[0]).toContain(page.get('#view').element)
    expect(page.get('#view').element).not.toBe(original)
    expect(page.get('#pause').attributes('disabled')).toBeUndefined()
    expect(stop).toHaveBeenCalledOnce()
  } finally {
    page.unmount()
  }
})
