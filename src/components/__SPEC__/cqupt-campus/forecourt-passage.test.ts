import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { TrafficPoint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { expect, it } from 'vitest'
import { CampusPath } from '@/components/cqupt-campus/sim/traffic/campus-path'
import { forecourtDetour } from '@/components/cqupt-campus/sim/traffic/forecourt-detour'

it('楼前通道两侧交错受阻时，从空隙绕过后汇回原路', () => {
  const route = Object.assign(
    new CampusPath(
      [
        [0, 0],
        [12, 0],
      ],
      0,
    ),
    { threshold: 11 },
  )

  const clear = (x: number, y: number) =>
    x >= -1 && x <= 11 && Math.abs(y) < 2.7 && !(x >= 1.3 && x <= 2 && y < 0.6)

  const canStep = ({ x, y }: TrafficPoint) => !(x >= 3 && x <= 4.1 && y > -0.6)

  const crossesRoad = (a: Coordinate, b: Coordinate) =>
    Math.min(a[1], b[1]) < -2

  const result = forecourtDetour(
    route.at(0),
    route,
    0,
    false,
    clear,
    crossesRoad,
    canStep,
  )

  expect(result).toBeTruthy()

  const { path, rejoin } = result!

  expect(rejoin).toBeGreaterThan(4.1)
  expect(path.at(0)).toMatchObject({ x: 0, y: 0 })
  expect(path.at(path.length).x).toBeCloseTo(route.at(rejoin).x)
  expect(path.at(path.length).y).toBeCloseTo(0)
  for (let d = 0; d <= path.length; d += 0.025) {
    const p = path.at(d)

    expect(clear(p.x, p.y) && canStep(p) && p.y >= -2).toBe(true)
  }
})

it('接点中心和两侧均被占用时，沿同一片步道的近侧汇入', () => {
  const route = Object.assign(
    new CampusPath(
      [
        [0, 0],
        [8, 0],
      ],
      0,
    ),
    { threshold: 7 },
  )

  const start = route.at(3)
  const clear = (x: number, y: number) => x >= -1 && Math.abs(y) < 2.2
  const canStep = (p: TrafficPoint) => p.x > 0.85

  const detour = forecourtDetour(
    start,
    route,
    3,
    true,
    clear,
    () => false,
    canStep,
  )

  expect(detour).toBeTruthy()
  expect(detour!.rejoin).toBe(0)

  const end = detour!.path.at(detour!.path.length)

  expect(Math.hypot(end.x, end.y)).toBeLessThanOrEqual(1.35)
  expect(canStep(end)).toBe(true)
})

it('楼前转弯也按实际圆角检查路缘', () => {
  const route = Object.assign(
    new CampusPath(
      [
        [0, 0],
        [12, 0],
      ],
      0,
    ),
    { threshold: 11 },
  )

  const crossesRoad = ([x, y]: Coordinate, [tx, ty]: Coordinate) => {
    const dx = tx - x,
      dy = ty - y

    const u = Math.min(
      1,
      Math.max(
        0,
        ((0.082 - x) * dx + (1.168 - y) * dy) / (dx * dx + dy * dy || 1),
      ),
    )

    return Math.hypot(x + dx * u - 0.082, y + dy * u - 1.168) < 0.052
  }

  const detour = forecourtDetour(
    route.at(0),
    route,
    0,
    false,
    () => true,
    crossesRoad,
    () => true,
  )

  expect(detour).toBeTruthy()

  const path = detour!.path

  for (let d = 0; d < path.length; d += 0.03) {
    const a = path.at(d),
      b = path.at(Math.min(path.length, d + 0.03))

    expect(crossesRoad([a.x, a.y], [b.x, b.y])).toBe(false)
  }
})
