import { expect, it } from 'vitest'
import { terrainPatches } from '@/components/cqupt-campus/world/terrain-patches'
import type { TerrainCell } from '@/components/cqupt-campus/kernel/model-types'

it('同色地形只描外缘，并保留内部异色地块的边界', () => {
  const patches = terrainPatches()

  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++) {
      const cell: TerrainCell = [
        [x, y, 0],
        [x + 1, y, 0],
        [x + 1, y + 1, 0],
        [x, y + 1, 0],
      ]

      patches.add(x === 1 && y === 1 ? 'sea' : 'grass', cell)
    }

  const rings = patches.finish()

  const area = (ring: number[][]) =>
    ring.reduce((sum, [x, y], i) => {
      const [u, v] = ring[(i + 1) % ring.length]

      return sum + (x * v - u * y) / 2
    }, 0)

  expect(
    rings
      .get('grass')
      ?.map(area)
      .sort((a, b) => a - b),
  ).toEqual([-1, 9])
  expect(rings.get('sea')?.map(area)).toEqual([1])
  expect(rings.get('grass')?.flat()).toHaveLength(16)
})
