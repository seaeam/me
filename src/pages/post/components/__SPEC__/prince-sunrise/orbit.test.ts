import { expect, it } from 'vitest'
import { silkPoint } from '../../prince-sunrise/silk'

const tau = 2 * Math.PI
const angles = Array.from({ length: 360 }, (_, i) => (i / 360) * tau)

it('横向星环绕到星球前后并在画面外闭合', () => {
  const points = angles.map((a) => silkPoint(a, 0, 1))
  const inside = points.filter((p) => Math.hypot(p.x, p.y) < 0.95)

  expect(inside.some((p) => p.depth < 0)).toBe(true)
  expect(inside.some((p) => p.depth > 0)).toBe(true)
  expect(points.some((p) => p.depth > 0 && p.x < -6 && p.y > 1)).toBe(true)
  expect(silkPoint(0, 0, 1)).toEqual(silkPoint(tau, 0, 1))
})

it('同一幅绸面在前景展开，侧向翻折时收成细边', () => {
  const widths = angles.map((a) => {
    const inner = silkPoint(a, -1, 1)
    const outer = silkPoint(a, 1, 1)

    return Math.hypot(inner.x - outer.x, inner.y - outer.y)
  })

  expect(Math.max(...widths)).toBeGreaterThan(2)
  expect(Math.min(...widths)).toBeLessThan(0.12)
})
