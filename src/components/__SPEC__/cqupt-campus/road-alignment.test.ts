import { expect, it } from 'vitest'
import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import { roadAlignment } from '@/components/cqupt-campus/sim/traffic/road-alignment'

it('规划校车车道时只对途经的建筑反复核对车身净距', () => {
  let reads = 0
  const bounds = { minX: -12, maxX: 12, minY: 200, maxY: 210 }

  const wall = {
    get box() {
      reads++

      return bounds
    },
    rings: [
      [
        [-12, 200],
        [12, 200],
        [12, 210],
        [-12, 210],
        [-12, 200],
      ],
    ],
  } as CampusBuilding

  const { lane } = roadAlignment(
    [
      [-20, 0],
      [20, 0],
    ],
    0,
    [wall],
  )

  expect(lane?.at(20)).toMatchObject({ x: 0, y: 1.45, h: 0 })
  expect(reads).toBeLessThan(20)
})
