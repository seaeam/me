// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { createWorld } from '../solid-world'
import { present } from '../../post/components/factory-yard/presentation'

vi.mock('../solid-world', () => ({ createWorld: vi.fn() }))
vi.mock('../grounds', () => ({
  makeGrounds: () => ({
    rim: [
      [0, 0],
      [20, 20],
    ],
  }),
}))
vi.mock('../plate', () => ({ paperLayer: () => ({ draw() {} }) }))
vi.mock('../../post/components/factory-yard/presentation', () => ({
  palette: () => ({}),
  present: vi.fn(),
}))

afterEach(() => vi.unstubAllGlobals())

it('暂停快进到闭馆的最后一帧也清除已离场访客的卡片、跟随和标签', async () => {
  configure({ colors: {}, locale: 'zh', present() {} })

  const { mountCampus } = await import('../view')
  let draw

  vi.stubGlobal('requestAnimationFrame', (fn) => {
    draw = fn

    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  class Observer {
    observe() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', Observer)
  vi.stubGlobal('IntersectionObserver', Observer)

  const canvas = document.createElement('canvas')

  canvas.setPointerCapture = canvas.releasePointerCapture = () => {}
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 800, 500)

  const land = document.createElement('canvas')

  land.getContext = () => ({ setTransform() {}, clearRect() {} })

  const guest = {
    place: { id: 'visitor', name: '访客', kind: 'guest', mobile: true },
    anchor: [10, 10],
    pose: { activity: 'reading', speed: 0 },
  }

  createWorld.mockReturnValue({
    items: [],
    places: [],
    theme() {},
    resize() {},
    dispose() {},
    update() {},
    setSelected() {},
    hit: () => guest,
    render(day) {
      guest.pose.hidden = day.hour() >= 22
    },
  })

  const onSelect = vi.fn(),
    onState = vi.fn()

  const view = mountCampus(canvas, land, {}, null, {
    language: () => 'zh',
    onSelect,
    onState,
  })

  try {
    view.togglePause()
    for (const type of ['pointerdown', 'pointerup'])
      canvas.dispatchEvent(
        new PointerEvent(type, {
          button: 0,
          isPrimary: true,
          clientX: 10,
          clientY: 10,
        }),
      )

    expect(onSelect).toHaveBeenLastCalledWith(guest.place)
    view.toggleFollow()

    let time = performance.now()

    for (let jump = 0; jump < 2; jump++) {
      view.skip()
      draw((time += 101))
    }

    expect(onState.mock.lastCall[0].clock).toBe('22:00')
    expect(onSelect).toHaveBeenLastCalledWith(null)
    expect(onState.mock.lastCall[0].following).toBe(false)
    expect(present).toHaveBeenCalledWith('tagSel', null)
  } finally {
    view.dispose()
  }
})
