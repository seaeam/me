import type { Coordinate } from '../kernel/geo-types'
import type { Bounds, Ring } from '../kernel/footprint'
import type { Locale, StationPin, Station } from '../page-types'
import type { CampusPose } from '../sim/traffic/actor-types'
import type { Road } from '../sim/traffic/traffic-types'
import { contains } from '../kernel/model'
import { placeName } from '../data/landmarks'

// Keep a crowded stop selectable at overview scale. Offsets are screen pixels,
// so zooming into the street naturally puts each marker back on its map point.
const offsets: Coordinate[] = [[0, 0]]

for (let ring = 1; ring <= 4; ring++) {
  for (let i = 0; i < ring * 8; i++) {
    const angle = (i * Math.PI) / (ring * 4)

    offsets.push([28 * ring * Math.cos(angle), 28 * ring * Math.sin(angle)])
  }
}

export function stationPins(
  points: Pick<StationPin, 'id' | 'x' | 'y'>[],
  width: number,
  height: number,
  focusId?: number | null,
) {
  const visible = points.filter(
    (p) => p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height,
  )

  const placed = new Map<number, StationPin>()

  const ordered = [...visible].sort(
    (a, b) => Number(b.id === focusId) - Number(a.id === focusId),
  )

  for (const p of ordered) {
    const x = Math.max(12, Math.min(width - 12, p.x))
    const y = Math.max(12, Math.min(height - 12, p.y))

    let left = x,
      top = y

    for (const [dx, dy] of offsets) {
      const cx = x + dx,
        cy = y + dy

      if (cx < 12 || cx > width - 12 || cy < 12 || cy > height - 12) continue
      if (
        [...placed.values()].some(
          (q) => Math.hypot(cx - q.left, cy - q.top) < 26,
        )
      )
        continue

      left = cx
      top = cy
      break
    }

    placed.set(p.id, { ...p, left, top })
  }

  return visible.map((p) => placed.get(p.id)!)
}

export function landmarkFrame(box: Bounds, width: number, height: number) {
  return {
    x: (box.minX + box.maxX) / 2,
    y: (box.minY + box.maxY) / 2,
    zoom:
      0.8 *
      Math.min(
        width / Math.max(1, box.maxX - box.minX),
        height / Math.max(1, box.maxY - box.minY),
      ),
  }
}

export function siteAt(
  markers: readonly { place: { id: string }; box: Bounds }[],
  x: number,
  y: number,
  zoom: number,
  fitZoom: number,
) {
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

export function nearestGround(rim: Ring, x: number, y: number): Coordinate {
  if (contains([x, y], rim)) return [x, y]

  let nearest: Coordinate = [x, y]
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

export function vehicleLocation(
  pose:
    | Pick<
        CampusPose,
        'x' | 'y' | 'hidden' | 'road' | 'roadAlong' | 'distance' | 'atStation'
      >
    | null
    | undefined,
  path: Road | null | undefined,
  stops: readonly Station[],
  lang: Locale,
) {
  if (!pose || pose.hidden) return null

  const lane = pose.road ?? path
  const at = pose.roadAlong ?? pose.distance

  const street =
    at == null
      ? undefined
      : lane?.streets?.find(({ from, to }) => at >= from && at < to)

  if (street) return { street: placeName(street, lang) }
  if (pose.atStation) return null

  // Use the published stop coordinates as a reference on unnamed roads.
  // The distance is measured on the map, independently of the vehicle's route.
  let nearest,
    distance = Infinity

  for (const stop of stops) {
    const gap = Math.hypot(pose.x - stop.center[0], pose.y - stop.center[1])

    if (gap < distance) {
      nearest = stop
      distance = gap
    }
  }

  if (!nearest) return null

  return {
    nearestStop: {
      name: lang === 'en' ? nearest.english : nearest.name,
      metres: distance < 5 ? 0 : 5 * Math.round(distance / 5),
    },
  }
}
