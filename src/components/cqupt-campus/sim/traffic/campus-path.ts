import { Path } from '@/pages/post/components/factory-yard/vendor/yard/kernel/path'
import type { Heading } from './traffic-types'

// Road geometry reaches every finite chainage by interpolation or extrapolation.
export class CampusPath extends Path {
  constructor(
    points: readonly (readonly number[])[],
    radius: number | ((point: number[]) => number) = 6,
    closed = false,
  ) {
    super(points, radius, closed)
  }

  override at(distance: number): Heading {
    const point = super.at(distance)

    if (!point) throw new RangeError('Invalid campus path distance')

    return point
  }
}
