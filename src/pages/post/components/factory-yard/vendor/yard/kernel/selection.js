import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { LINE } from '../theme'

export function selectionLine() {
  const line = new LineSegments2(new LineSegmentsGeometry(), LINE.live)
  line.raycast = () => {}
  line.frustumCulled = false
  line.visible = false
  return line
}

export function drawSegments(line, positions) {
  line.geometry.dispose()
  line.geometry = new LineSegmentsGeometry().setPositions(positions)
}

export function corners(width, depth) {
  const length = Math.min(3, width / 3, depth / 3)
  const points = []
  for (const [x, dx] of [[0, 1], [width, -1]])
    for (const [z, dz] of [[0, 1], [depth, -1]])
      points.push(x, 0, z, x + dx * length, 0, z, x, 0, z, x, 0, z + dz * length)
  return points
}

export function routeDashes(distance, vertex) {
  const points = []
  for (let d = 0; d < distance; d += 1.6) {
    vertex(d).toArray(points, points.length)
    vertex(Math.min(d + 0.8, distance)).toArray(points, points.length)
  }
  return points
}
