import { contains, type Ring } from '../../kernel/footprint'
import type { TrafficPath } from './traffic-types'

export interface Monument {
  center: readonly number[]
  name?: string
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

  return {
    destination: gate?.name ?? '向' + side + '出校园',
    destinationAlong: along,
  }
}
