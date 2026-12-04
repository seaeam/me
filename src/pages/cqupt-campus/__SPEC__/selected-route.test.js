// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const { selectedRoute } = await import('../selected-route')

const boundary = [
  [0, -5],
  [23, -5],
  [23, 5],
  [12.35, 5],
  [12.35, -2],
  [12.15, -2],
  [12.15, 5],
  [0, 5],
  [0, -5],
]

const road = { length: 40, at: (x) => ({ x, y: 0, h: 0 }) }
const slope = (x) => x * 0.2

it.each(['student', 'car', 'cycle', 'shuttle', 'van'])(
  '%s 的引导线裁到校界，保留边缘内的半段虚线和实际地面高度',
  (kind) => {
    const route = selectedRoute(road, slope, kind, null, 1, boundary)
    const pose = { distance: 2, terminal: true }

    route.update(pose, 0)

    const start = route.line.geometry.getAttribute('instanceStart')
    const end = route.line.geometry.getAttribute('instanceEnd')

    for (let i = 0; i < start.count; i++) {
      const a = start.getX(i),
        b = end.getX(i)

      expect(Math.max(a, b)).toBeLessThanOrEqual(23)
      expect(a < 12.35 - 1e-6 && b > 12.15 + 1e-6).toBe(false)
      expect(end.getY(i)).toBeCloseTo(slope(b) + 0.24)
    }

    route.update({ distance: 30, terminal: true }, 1)
    expect(route.line.visible).toBe(false)
    route.dispose()
  },
)

it('校界外的下一站不显示标签，仍可看见校内的剩余路线', () => {
  const route = selectedRoute(road, slope, 'van', null, 1, boundary)

  expect(route.update({ distance: 2, road, nextStopAlong: 35 }, 0)).toBeNull()
  expect(route.line.visible).toBe(true)
  route.dispose()
})
