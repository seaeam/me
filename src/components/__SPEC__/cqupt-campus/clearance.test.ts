import { expect, it } from 'vitest'
import * as clearance from '@/components/cqupt-campus/kernel/clearance'

it('邻近建筑查询在网格边界、院内和墙角保留实际净距', () => {
  const building = {
    box: { minX: -33, maxX: 33, minY: -4, maxY: 16 },
    rings: [
      [
        [-33, -4],
        [33, -4],
        [33, 16],
        [-33, 16],
        [-33, -4],
      ],
      [
        [-5, 0],
        [5, 0],
        [5, 8],
        [-5, 8],
        [-5, 0],
      ],
    ],
  }

  expect(clearance.walkingClearance).toBeTypeOf('function')

  const clear = clearance.walkingClearance([building])

  for (const radius of [0, 0.48, 0.56, 7.3])
    for (const x of [-40, -33.5, -32, -5.2, 0, 32, 33.5, 36, 90])
      for (const y of [-4.2, 0.7, 4, 15, 16.5, 35])
        expect(clear(x, y, radius)).toBe(
          !clearance.occupies([x, y], building, radius),
        )
})

it('校园路线沿楼墙两端切开，身宽或车宽决定两段的起止位置', () => {
  const building = {
    box: { minX: -2, maxX: 2, minY: -3, maxY: 3 },
    rings: [
      [
        [-2, -3],
        [2, -3],
        [2, 3],
        [-2, 3],
        [-2, -3],
      ],
    ],
  }

  const path = { length: 100, at: (d: number) => ({ x: -50 + d, y: 0, h: 0 }) }

  expect(clearance.clearRuns(path, [], 3)).toEqual([path])
  for (const [radius, stop] of [
    [0.5, 4],
    [4, 8],
  ]) {
    const [first, second] = clearance.clearRuns(path, [building], radius)

    expect(first.at(first.length).x).toBe(-stop)
    expect(second.at(0).x).toBe(stop)
  }
})
