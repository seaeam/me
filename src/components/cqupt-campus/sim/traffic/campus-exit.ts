import { placeName } from '../../data/landmarks'
import { contains, type Ring } from '../../kernel/footprint'
import type { TrafficPath } from './traffic-types'

export interface Monument {
  center: readonly number[]
  name?: string
  english?: string
}

// An access point is the surveyed road vertex where traffic crosses the
// campus boundary. Nearby landmarks identify otherwise unnamed access points.
export function campusAccessPoints(
  points: readonly (readonly number[])[],
  monuments: readonly Monument[],
  landmarks: readonly Monument[],
) {
  const exits = [...monuments]

  const compass = [
    ['东', 'east'],
    ['东南', 'southeast'],
    ['南', 'south'],
    ['西南', 'southwest'],
    ['西', 'west'],
    ['西北', 'northwest'],
    ['北', 'north'],
    ['东北', 'northeast'],
  ]

  for (const center of points) {
    if (
      exits.some(
        (p) =>
          Math.hypot(p.center[0] - center[0], p.center[1] - center[1]) < 20,
      )
    )
      continue

    let gap = Infinity,
      near: Monument | undefined

    for (const place of landmarks) {
      if (!place.name) continue

      const distance = Math.hypot(
        place.center[0] - center[0],
        place.center[1] - center[1],
      )

      if (distance < gap) {
        gap = distance
        near = place
      }
    }

    if (!near) continue

    const [x, y] = near.center

    const side =
      compass[
        (8 +
          Math.round(
            (4 * Math.atan2(center[1] - y, center[0] - x)) / Math.PI,
          )) %
          8
      ]

    const zh = placeName(near, 'zh')
    const en = near.english ?? placeName(near, 'en')

    exits.push({
      center,
      name:
        gap < 35
          ? zh + '附近的校园出入口'
          : zh + '方向的校园出入口（' + side[0] + '侧）',
      english: 'Campus access ' + side[1] + ' of ' + en,
    })
  }

  return exits
}

// Through lanes and their pavements extend beyond the displayed campus.
// Place the destination at the last point on the campus side of that crossing.
export function campusExit(
  lane: TrafficPath,
  boundary?: Ring,
  monuments: readonly Monument[] = [],
) {
  let along = lane.length
  let p = lane.at(along)

  while (boundary && along > 0 && !contains([p.x, p.y], boundary)) {
    along = Math.max(0, along - 0.25)
    p = lane.at(along)
  }

  const gate = monuments.find(
    (m) => Math.hypot(m.center[0] - p.x, m.center[1] - p.y) <= 20,
  )

  const dx = Math.cos(p.h),
    dy = Math.sin(p.h)

  const side =
    Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '东' : '西') : dy > 0 ? '南' : '北'

  const destination = gate?.name ?? '向' + side + '出校园'

  return {
    destination,
    destinationEnglish: gate?.english ?? placeName({ name: destination }, 'en'),
    destinationAlong: along,
  }
}
