// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import TerrainLandscape from '../terrain-landscape/index.vue'
import type { Scene } from '../terrain-landscape/scene'
import { factoryRenderer } from '../terrain-landscape/factory-renderer'

function mountLandscape(scene?: Scene, phone = false) {
  let intersect!: (visible: boolean) => void
  let width = 360
  let resize!: () => void
  const motion = Object.assign(new EventTarget(), { matches: false })
  let tick!: FrameRequestCallback

  const frame = vi.fn((callback: FrameRequestCallback) => {
    tick = callback

    return 17
  })

  const clear = vi.fn()
  const reset = vi.fn()
  const noop = () => {}

  const context = new Proxy(
    { clearRect: clear, setTransform: reset },
    {
      get(target, property) {
        return Reflect.get(target, property) ?? noop
      },
    },
  )

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(
    HTMLCanvasElement.prototype,
    'clientWidth',
    'get',
  ).mockImplementation(() => width)
  vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(
    180,
  )
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = (visible) => notify([{ isIntersecting: visible }])
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(notify: () => void) {
        resize = notify
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', (query: string) =>
    query.includes('pointer: coarse') ? { matches: phone } : motion,
  )
  vi.stubGlobal('requestAnimationFrame', frame)

  const cancel = vi.fn()

  vi.stubGlobal('cancelAnimationFrame', cancel)

  const wrapper = mount(TerrainLandscape, {
    props: { scene: scene ?? 'summit', footer: !scene },
  })

  return {
    wrapper,
    motion,
    frame,
    clear,
    reset,
    cancel,
    intersect,
    tick: (now: number) => tick(now),
    resize: (nextWidth: number) => {
      width = nextWidth
      resize()
    },
  }
}

it('地形离屏时暂停，返回视口复用画布，减少动效时只绘制静帧', () => {
  const { wrapper, motion, frame, clear, reset, cancel, intersect, resize } =
    mountLandscape()

  expect(frame).not.toHaveBeenCalled()
  intersect(true)
  expect(frame).toHaveBeenCalledTimes(1)
  intersect(false)
  expect(cancel).toHaveBeenCalledWith(17)
  intersect(true)
  expect(reset).toHaveBeenCalledTimes(1)

  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  expect(clear).toHaveBeenCalledTimes(1)
  expect(frame).toHaveBeenCalledTimes(2)
  resize(390)
  expect(reset).toHaveBeenCalledTimes(2)
  expect(clear).toHaveBeenCalledTimes(2)
  wrapper.unmount()
  motion.dispatchEvent(new Event('change'))
  expect(clear).toHaveBeenCalledTimes(2)
})

it('手机河谷停稳后停止重绘，手指滑过后继续产生视差并允许页面滚动', () => {
  const { wrapper, clear, intersect, tick } = mountLandscape('canyon')

  intersect(true)
  for (const now of [0, 2050, 6000, 12000, 18000]) tick(now)

  clear.mockClear()
  tick(18100)
  expect(clear).not.toHaveBeenCalled()

  const touch = new PointerEvent('pointermove', {
    pointerType: 'touch',
    clientX: 16,
    clientY: 32,
    cancelable: true,
  })

  window.dispatchEvent(touch)
  tick(18300)
  expect(touch.defaultPrevented).toBe(false)
  expect(clear).toHaveBeenCalledTimes(1)
  wrapper.unmount()
})

function yardContext(methods: Partial<CanvasRenderingContext2D> = {}) {
  const noop = () => {}

  return new Proxy(methods, {
    get: (target, key) => Reflect.get(target, key) ?? noop,
  }) as CanvasRenderingContext2D
}

function mockYardSheets(ctx: CanvasRenderingContext2D) {
  vi.stubGlobal(
    'Path2D',
    class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
}

it('支持离屏绘制时，首帧货场不占用页面线程生成静态图层', () => {
  mockYardSheets(yardContext())

  const worker = mockFactoryWorker()
  const view = mountLandscape('factory')

  view.intersect(true)
  view.tick(20)

  expect(
    worker.postMessage.mock.calls.map(([message]) => message.type),
  ).toEqual(['init', 'frame'])
  view.wrapper.unmount()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

function mockFactoryWorker() {
  const worker = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: vi.fn<(event: { data: { close(): void } | null }) => void>(),
  }

  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      transferToImageBitmap() {}
    },
  )
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        return worker
      }
    },
  )

  return worker
}

it('货场后台绘制未结束时保留最新镜头，离开页头后释放迟到的位图', () => {
  const worker = mockFactoryWorker()
  const drawImage = vi.fn()
  const renderer = factoryRenderer(yardContext({ drawImage }), 390, 121, 2)

  for (const time of [1, 2, 3]) renderer.paint(time, 0, 0, 1)

  expect(worker.postMessage).toHaveBeenCalledTimes(2)

  const bitmap = { close: vi.fn() }

  worker.onmessage({ data: bitmap })
  expect(worker.postMessage.mock.lastCall).toEqual([
    { type: 'frame', frame: [3, 0, 0, 1] },
  ])
  expect(drawImage).toHaveBeenCalledTimes(1)
  expect(bitmap.close).toHaveBeenCalledOnce()

  renderer.dispose()
  worker.onmessage({ data: bitmap })
  expect(drawImage).toHaveBeenCalledTimes(1)
  expect(bitmap.close).toHaveBeenCalledTimes(2)
})

it('后台画布不可用时在当前页头补画用户已请求的货场', () => {
  const worker = mockFactoryWorker()

  mockYardSheets(yardContext())

  const drawImage = vi.fn()
  const renderer = factoryRenderer(yardContext({ drawImage }), 390, 121, 2)

  renderer.paint(0, 0, 0, 1)
  worker.onmessage({ data: null })
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(drawImage).toHaveBeenCalled()
  renderer.dispose()
})

it('手机等待线稿和后台时不消耗展开时间，长帧恢复后仍从左侧展开', () => {
  const worker = mockFactoryWorker()
  const view = mountLandscape('factory', true)

  try {
    view.intersect(true)
    view.tick(0)
    view.tick(2400)
    worker.onmessage({ data: { close() {} } })
    view.tick(2450)
    view.tick(2467)
    view.tick(4600)

    const [edge, , span] = view.clear.mock.lastCall!

    expect(edge).toBeGreaterThan(0)
    expect(edge).toBeLessThan(90)
    expect(edge + span).toBe(360)
  } finally {
    view.wrapper.unmount()
  }
})

function factoryOpening() {
  const opening = document.createElement('img')

  Object.defineProperties(opening, {
    naturalWidth: { value: 780 },
    naturalHeight: { value: 340 },
  })

  return opening
}

it('手机没有后台画布时先展开开场线稿，再分帧准备实时场景', () => {
  vi.stubGlobal('Worker', undefined)

  const scheduled = vi.fn<typeof requestAnimationFrame>().mockReturnValue(1)

  vi.stubGlobal('requestAnimationFrame', scheduled)

  let clock = 0

  vi.spyOn(performance, 'now').mockImplementation(() => clock++)

  const sheets = vi.fn()

  mockYardSheets(yardContext({ stroke: sheets }))

  const drawImage = vi.fn()
  const opening = factoryOpening()

  const renderer = factoryRenderer(
    yardContext({ drawImage }),
    390,
    121,
    2,
    opening,
  )

  try {
    renderer.paint(0.1, 0, 0, 0.15)
    expect(drawImage).toHaveBeenCalledWith(opening, 0, 0, 390, 170)
    expect(sheets).not.toHaveBeenCalled()
    // Each callback may enqueue the next slice. The last one presents live ink.
    for (const [prepare] of scheduled.mock.calls) prepare(0)

    expect(scheduled.mock.calls.length).toBeGreaterThan(1)
    expect(
      drawImage.mock.calls.some(
        ([source]) => source instanceof HTMLCanvasElement,
      ),
    ).toBe(true)
  } finally {
    renderer.dispose()
  }
})
