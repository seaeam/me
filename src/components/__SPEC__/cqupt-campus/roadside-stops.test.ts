import { expect, it } from 'vitest'
import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import { surveyFrontages } from '@/components/cqupt-campus/sim/traffic/roadside-stops'

it('寻找两处停车点时复用重叠进出车段的米标，仍选最近的可停位置', () => {
  let visits = 0

  const road = {
    length: 210,
    at: (x: number) => {
      visits++

      return { x, y: 0, h: 0 }
    },
  }

  const buildings = [70, 155].map(
    (x, i) =>
      ({
        kind: 'building',
        id: `building-${i}`,
        name: `场馆${i}`,
        center: [x, 12],
        box: { minX: x - 2, maxX: x + 2, minY: 10, maxY: 14 },
        rings: [
          [
            [x - 2, 10],
            [x + 2, 10],
            [x + 2, 14],
            [x - 2, 14],
            [x - 2, 10],
          ],
        ],
      }) as CampusBuilding,
  )

  const stops = surveyFrontages(road, buildings, () => true)

  expect(stops.map((s) => [s.place.name, s.along])).toEqual([
    ['场馆0', 68],
    ['场馆1', 154],
  ])
  expect(visits).toBeLessThanOrEqual(road.length + 1)
})
