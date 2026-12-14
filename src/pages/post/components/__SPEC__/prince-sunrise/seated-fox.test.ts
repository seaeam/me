import { beforeEach, expect, it, vi } from 'vitest'
import { paintInhabitants } from '../../prince-sunrise/inhabitants'
import { foxGarden, seatedFox } from '../../prince-sunrise/rose-garden'
import type { YardContext } from '@/components/terrain-landscape/factory-surface'

beforeEach(() => {
  vi.stubGlobal(
    'Path2D',
    class {
      constructor(public d: string) {}
      rect() {}
    },
  )
})

function sheet() {
  const shapes: string[] = []
  const contours: { ink: string; dash: number[]; width: number }[] = []
  const gradient = vi.fn(() => ({ addColorStop() {} }))
  let dash: number[] = []

  const pen = new Proxy(
    {
      createLinearGradient: gradient,
      createRadialGradient: gradient,
      fill(path?: { d: string }) {
        if (path) shapes.push(path.d)
      },
      setLineDash(parts: number[]) {
        dash = parts
      },
      stroke(this: YardContext) {
        if (dash.length)
          contours.push({
            ink: String(this.strokeStyle),
            dash,
            width: this.lineWidth,
          })
      },
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  ) as unknown as YardContext

  return { pen, shapes, contours, gradient }
}

it.each([false, true])(
  '麦田里的狐狸与小王子共用轮廓墨色和断笔比例，暗色 %s',
  (dark) => {
    const prince = sheet()
    const body = sheet()
    const ears = sheet()

    paintInhabitants(prince.pen, 230, dark)
    foxGarden(sheet().pen, body.pen, ears.pen, 520, () => 160, dark)

    const [reference] = prince.contours

    for (const layer of [body, ears]) {
      const [rim] = layer.contours

      expect(rim?.ink).toBe(reference.ink)
      expect(rim.dash.map((v) => v / rim.width)).toEqual(
        reference.dash.map((v) => expect.closeTo(v / reference.width)),
      )
    }
  },
)

it('耳朵单独着色，转动时不会带动脸和身体', () => {
  const body = sheet()
  const ears = sheet()

  foxGarden(sheet().pen, body.pen, ears.pen, 520, () => 160, false)

  expect(ears.shapes.length).toBeGreaterThan(0)
  expect(body.shapes.filter((d) => ears.shapes.includes(d))).toEqual([])
})

it('幼狐歪头看向左上方，两只眼睛始终留在脸上', () => {
  const body = sheet()
  const ears = sheet()
  const eyes: [number, number][] = []

  body.pen.ellipse = (x, y, rx, ry) => {
    if (ry > rx) eyes.push([x, y])
  }
  foxGarden(sheet().pen, body.pen, ears.pen, 520, () => 160, false)

  expect(eyes).toHaveLength(2)

  const [left, right] = eyes.sort((a, b) => a[0] - b[0])

  expect(left[1]).toBeLessThan(right[1])
})

it('书页保留原来的渐变插画', () => {
  const print = sheet()

  seatedFox(print.pen, false)

  expect(print.gradient).toHaveBeenCalled()
})
