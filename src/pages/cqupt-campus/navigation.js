import { contains } from './model'

export function landmarkFrame(box, width, height) {
  return {
    x: (box.minX + box.maxX) / 2,
    y: (box.minY + box.maxY) / 2,
    zoom:
      0.94 *
      Math.min(
        width / Math.max(1, box.maxX - box.minX),
        height / Math.max(1, box.maxY - box.minY),
      ),
  }
}

export function siteAt(markers, x, y, zoom, fitZoom) {
  if (zoom <= 1.3 * fitZoom) return ''

  let id = ''
  let best = Infinity

  for (const { place, box } of markers) {
    if (x < box.minX || x > box.maxX || y < box.minY || y > box.maxY) continue

    const d = Math.hypot(
      x - (box.minX + box.maxX) / 2,
      y - (box.minY + box.maxY) / 2,
    )

    if (d < best) {
      best = d
      id = place.id
    }
  }

  return id
}

export function nearestGround(rim, x, y) {
  if (contains([x, y], rim)) return [x, y]

  let nearest = [x, y]
  let best = Infinity

  for (let i = 1; i < rim.length; i++) {
    const [ax, ay] = rim[i - 1]

    const dx = rim[i][0] - ax,
      dy = rim[i][1] - ay

    const t = Math.min(
      1,
      Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
    )

    const px = ax + t * dx,
      py = ay + t * dy

    const dist = (px - x) ** 2 + (py - y) ** 2

    if (dist < best) {
      nearest = [px, py]
      best = dist
    }
  }

  return nearest
}
