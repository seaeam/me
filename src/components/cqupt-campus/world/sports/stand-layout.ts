import type { CampusField } from '../../kernel/model-types'
import { courtAxes } from './court'

// The uncovered terraces remain visible from above. Each group sits halfway
// between two stair aisles, with the seat contact behind the tread's nosing.
export const terracePitch = 0.82

export const terraceRise = 0.34

export const terraceFront = (rows: number) => 1.2 + rows * terracePitch

export function openTerrace(field: CampusField) {
  const { point, ab, bc } = courtAxes(field.frame)
  const width = Math.min(ab, bc)
  const east = point(0.5, 0)[0] > point(0.5, 1)[0] ? 0 : 1

  return Array.from({ length: 10 }, (_, n) => {
    const row = 1 + (n % 3)
    // The second block can be seen through the gap between the residences.
    const section = [1, 0, 2, 3, 4][Math.floor(n / 2)]

    const along =
      0.13 + ((0.5 + section) * 0.74) / 6 + ((n % 2) * 0.8) / Math.max(ab, bc)

    const depth = terraceFront(5) - row * terracePitch - 0.24
    const [x, y] = point(along, east + ((1 - 2 * east) * depth) / width)

    return { x, y, top: 0.3 + row * terraceRise }
  })
}
