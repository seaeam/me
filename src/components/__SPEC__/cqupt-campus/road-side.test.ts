import { expect, it } from 'vitest'
import { roadSide } from '@/components/cqupt-campus/kernel/road-side'

it('弧长精确落在采样点、重复点以及路端外时保持原有插值', () => {
  // Equally spaced source samples first coincide, then advance at twice the rate.
  const lane = roadSide(
    {
      length: 45,
      at(d) {
        return { x: Math.max(0, d - 9) * 2, y: 0, h: 0 }
      },
    },
    0,
  )

  for (const d of [0, 0.1, 0.9, 1, 31.133, 70.2, 72, 72.4])
    expect(lane.at(d)).toEqual({ x: d, y: 0, h: 0 })

  expect(lane.at(-0.15)).toEqual({ x: 0, y: 0, h: 0 })

  const zero = roadSide({ length: 1, at: () => ({ x: 3, y: 4, h: 0 }) }, 0)

  for (const d of [-1, 0, 1]) expect(zero.at(d)).toEqual({ x: 3, y: 4, h: 0 })
})
