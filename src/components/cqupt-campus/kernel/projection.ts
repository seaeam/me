import type { Coordinate } from './geo-types'
import type { Ring } from './footprint'
import { OrthographicCamera, Vector3 } from 'three'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'

// Keep Factory Yard's east / south / up convention. A fixed bearing lets the
// ground drawing and the depth-tested models share one orthographic projection.
export function makeProjection() {
  const direction = W(1, 1, 1).normalize()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 1, 10000)

  camera.position.copy(direction).multiplyScalar(4000)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()

  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0)
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1)

  function project([x, y]: readonly number[], altitude: number): Coordinate {
    return [
      x * right.x + y * right.z + altitude * right.y,
      -(x * up.x + y * up.z + altitude * up.y),
    ]
  }

  const depth = ([x, y]: readonly number[]) => x * direction.x + y * direction.z

  return { camera, direction, right, up, project, depth }
}

export function path(rings: readonly Ring[], close = true) {
  const result = new Path2D()

  for (const points of rings) {
    result.moveTo(points[0][0], points[0][1])
    for (const point of points.slice(1)) result.lineTo(point[0], point[1])

    if (close) result.closePath()
  }

  return result
}

export function subdivide(points: Coordinate[], spacing = 12) {
  const result = [points[0]]

  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1]
    const dx = points[i][0] - x
    const dy = points[i][1] - y
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / spacing))

    for (let j = 1; j <= steps; j++)
      result.push([x + (dx * j) / steps, y + (dy * j) / steps])
  }

  return result
}
