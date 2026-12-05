import { Path } from './path'
import { W } from './iso'
import { ring } from '../world/ground'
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
  const geometry = line.geometry
  const buffer = geometry.attributes.instanceStart?.data

  if (buffer && positions.length <= buffer.array.length) {
    buffer.array.set(positions)
    buffer.clearUpdateRanges()
    if (positions.length) {
      buffer.addUpdateRange(0, positions.length)
      buffer.needsUpdate = true
    }
    // The allocation lasts for the trip. Only the live prefix is drawn and
    // measured, so a consumed dash or a previous stop cannot leave a trace.
    geometry.instanceCount = positions.length / buffer.stride
    geometry.boundingBox.setFromArray(buffer.array.subarray(0, positions.length))
    geometry.boundingBox.getBoundingSphere(geometry.boundingSphere)

    return
  }

  geometry.dispose()
  line.geometry = new LineSegmentsGeometry().setPositions(positions)
}

export function topCenter(bounds) {
  return W((bounds.min.x + bounds.max.x) / 2, (bounds.min.z + bounds.max.z) / 2, bounds.max.y)
}

export function corners(width, depth) {
  const length = Math.min(3, width / 3, depth / 3)
  const points = []
  for (const [x, dx] of [[0, 1], [width, -1]])
    for (const [z, dz] of [[0, 1], [depth, -1]])
      points.push(x, 0, z, x + dx * length, 0, z, x, 0, z, x, 0, z + dz * length)
  return points
}

export const routeDashLength = 0.8

export function routeDashes(distance, vertex) {
  const points = []
  for (let d = 0; d < distance; d += 2 * routeDashLength) {
    vertex(d).toArray(points, points.length)
    vertex(Math.min(d + routeDashLength, distance)).toArray(points, points.length)
  }
  return points
}

export function routeGeometry(route, isPerson, height = () => 0) {
  const path = route && (route.path ?? new Path(route.pts, 0.01))
  if (!path?.length) return null

  const start = route.s ?? 0
  const end = route.closed ? start + path.length : path.length
  const points = routeDashes(end - start, d => {
    const s = start + d, p = path.at(s)
    return W(p.x, p.y, height(p.x, p.y, s) + 0.24)
  })
  if (!route.next) return { points, next: null }

  const [x, y] = route.next
  const next = { p: W(x, y, height(x, y, end) + 0.24), stop: route.stop }
  for (const v of ring(x, y, isPerson ? 1.1 : 3.2, 0, 32)) {
    v.y = height(v.x, v.z, end) + 0.24
    v.toArray(points, points.length)
  }
  return { points, next }
}

// Through traffic follows the remaining lane. Only a scheduled stop gets a ring.
export function vehicleIntent(path, s, stopAt, stop, closed = path.closed) {
  const p = stopAt == null ? null : path.at(stopAt)
  return { path, s, closed, next: p && [p.x, p.y], stop }
}

export function selectionText(name, status) {
  return [name, status].filter(Boolean).join(' · ')
}

export function nextTagVisible(stop, anchor, width, height) {
  return stop && anchor && stop[0] > 0 && stop[0] < width &&
    stop[1] > 30 && stop[1] < height &&
    Math.hypot(stop[0] - anchor[0], stop[1] - anchor[1]) > 70
}

export function walkingIntent(x, y, steps) {
  const pts = [[x, y]]
  for (const step of steps) {
    if (step.do === 'walk' && typeof step.to !== 'function') pts.push(step.to)
  }
  return pts.length < 2 ? null : { pts, next: pts[pts.length - 1] }
}
