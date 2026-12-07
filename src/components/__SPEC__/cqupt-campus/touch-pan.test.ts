// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { OrthographicCamera } from 'three'
import { viewPointer } from '@/components/cqupt-campus/renderer/view-input'
import { touchPan } from '@/components/cqupt-campus/renderer/touch-pan'

it('平移复用带边缘的画面，刷新动态物件并在手势结束后还原投影', () => {
  const camera = new OrthographicCamera(-100, 100, 200, -200)
  const canvas = document.createElement('canvas')
  const land = document.createElement('canvas')
  const pan = touchPan(canvas, land, camera)
  const draw = vi.fn(() => camera.right)

  pan.resize(200, 400, 2, 40)
  pan.start()
  pan.render(0, 100, 200, draw)
  expect(draw.mock.results[0].value).toBeGreaterThan(100)
  expect(camera.right).toBe(100)
  expect(pan.reusable(16, 110, 201)).toBe(true)
  pan.shift(110, 201)
  expect(draw).toHaveBeenCalledTimes(1)
  expect(canvas.style.transform).toContain('10px, 1px')
  expect(land.style.transform).toBe(canvas.style.transform)
  expect(pan.reusable(32, 370, 201)).toBe(false)
  pan.render(32, 370, 201, draw)
  expect(draw).toHaveBeenCalledTimes(2)
  expect(pan.reusable(600, 370, 201)).toBe(false)
  pan.render(600, 370, 201, draw)
  expect(draw).toHaveBeenCalledTimes(3)
  pan.end()
  pan.render(616, 370, 201, draw)
  expect(camera.right).toBe(100)
  expect(draw).toHaveBeenCalledTimes(4)
  expect(canvas.style.transform).toBe('')
})

it('折返至起点仍是一次拖动，松手后下一次点按可以选中', () => {
  const canvas = document.createElement('canvas')
  const pick = vi.fn()
  const drag = vi.fn()
  const noop = () => {}

  const dispose = viewPointer(canvas, {
    pick,
    drag,
    endDrag: noop,
    hover: noop,
    moved: noop,
    pointerLeave: noop,
  })

  function point(type: string, x: number) {
    canvas.dispatchEvent(
      new PointerEvent(type, {
        clientX: x,
        clientY: 20,
        button: 0,
        pointerType: 'touch',
        isPrimary: true,
      }),
    )
  }

  try {
    point('pointerdown', 10)
    point('pointermove', 35)
    point('pointermove', 70)
    point('pointerup', 10)
    expect(pick).not.toHaveBeenCalled()
    expect(drag).toHaveBeenCalledTimes(1)
    point('pointerdown', 10)
    point('pointerup', 10)
    expect(pick).toHaveBeenCalledExactlyOnceWith(10, 20)
  } finally {
    dispose()
  }
})
