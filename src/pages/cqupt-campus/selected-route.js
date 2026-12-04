import { frontOffset } from './actor-model'
import {
  selectionLine,
  drawSegments,
  routeGeometry,
  walkingIntent,
  vehicleIntent,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'

export function selectedRoute(path, ground, kind, destination, scale = 1) {
  const line = selectionLine()
  const station = kind === 'shuttle' || kind === 'van'

  // Sample the centre of each bend once. Collinear points collapse to the
  // actual destination, just as a Yard walk has only its pending walk steps.
  const waypoints = []

  if (!path.closed && ['student', 'runner', 'player'].includes(kind)) {
    for (let d = 0; d < path.length + 2; d += 2) {
      const distance = Math.min(d, path.length),
        p = path.at(distance)

      const step = { distance, do: 'walk', to: [p.x, p.y] }

      const a = waypoints.at(-2)?.to,
        b = waypoints.at(-1)?.to

      if (
        a &&
        b &&
        (b[0] - a[0]) * (p.x - b[0]) + (b[1] - a[1]) * (p.y - b[1]) > 0 &&
        Math.abs((b[0] - a[0]) * (p.y - b[1]) - (b[1] - a[1]) * (p.x - b[0])) <
          0.015
      )
        waypoints.pop()

      waypoints.push(step)
      if (distance === path.length) break
    }
  }

  const idle = new Set([
    'resting',
    'closed',
    'offDuty',
    'offCampus',
    'boarding',
    'loading',
    'delivering',
    'sheltering',
    'packing',
    'givingWay',
  ])

  let lastTime = -Infinity,
    returning,
    lastStop,
    stop = null

  return {
    line,
    update(pose, time) {
      if (
        !pose ||
        pose.hidden ||
        pose.seated ||
        kind === 'rider' ||
        (idle.has(pose.activity) &&
          !(
            station &&
            pose.road &&
            ['boarding', 'loading', 'delivering'].includes(pose.activity)
          ))
      ) {
        line.visible = false

        return null
      }
      if (
        line.visible &&
        returning === pose.returning &&
        lastStop === pose.nextStopAlong &&
        time - lastTime < 0.25
      )
        return stop

      lastStop = pose.nextStopAlong
      lastTime = time
      returning = pose.returning

      const start = pose.distance ?? 0,
        end = returning ? 0 : path.length

      const first = path.at(start)

      const terminus = path.at(end),
        person = kind === 'student' || pose.walkingHome

      let next =
        (station && !pose.terminal) || person ? [terminus.x, terminus.y] : null

      let intent = { path, s: start, closed: path.closed, next }

      if (person && !path.closed) {
        const pending = returning
          ? waypoints.filter((p) => p.distance < start - 0.01).reverse()
          : waypoints.filter((p) => p.distance > start + 0.01)

        intent = walkingIntent(pose.x ?? first.x, pose.y ?? first.y, pending)
      } else if (kind in frontOffset) {
        const road = pose.road ?? path
        const backwards = !pose.road && returning

        const lane = backwards
          ? { length: road.length, at: (d) => road.at(road.length - d) }
          : road

        const centre =
          pose.roadAlong ?? (backwards ? road.length - start : start)

        const bumper = centre + frontOffset[kind] * scale
        const nose = lane.closed ? bumper : Math.min(lane.length, bumper)
        let target = null

        if (station && !pose.terminal)
          target = pose.road ? pose.nextStopAlong : lane.length

        intent = vehicleIntent(lane, nose, target)
        next = intent.next
      } else if (returning) {
        intent = {
          path: { length: start, at: (d) => path.at(start - d) },
          next,
        }
      }

      const data = routeGeometry(intent, person, (x, y, d) =>
        ground(x, y, returning ? start - d : person ? start + d : d),
      )

      line.visible = !!data?.points.length
      if (line.visible) drawSegments(line, data.points)

      stop = station || (destination && !returning) ? next : null

      return stop
    },
    dispose() {
      line.geometry.dispose()
    },
  }
}
