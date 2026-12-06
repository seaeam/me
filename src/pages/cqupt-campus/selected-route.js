import { clipRouteSegments } from './route-boundary'
import { contains } from './model'
import { inReverse } from './motor-traffic'
import { frontOffset, parkedFront } from './actor-model'
import { serviceMarker, stepHeight } from './shuttle-stop'
import {
  selectionLine,
  drawSegments,
  routeDashLength,
  routeGeometry,
  vehicleIntent,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'

// A bumper can swing off the lane on a bend, and a walker can step aside.
// Join the mapped route from the position actually shown on screen.
function joinLane(intent, front, reach, vehicleDirection) {
  const { path, closed } = intent
  let start = intent.s

  if (!front) return intent

  const nominal = path.at(start)

  if (Math.hypot(front.x - nominal.x, front.z - nominal.y) < 0.001)
    return intent

  // Pitch shortens the bumper's horizontal reach. If it is already on the
  // lane, start at that chainage and keep the curve immediately ahead of it.
  if (vehicleDirection && Number.isFinite(nominal.h)) {
    const shift =
      vehicleDirection *
      ((front.x - nominal.x) * Math.cos(nominal.h) +
        (front.z - nominal.y) * Math.sin(nominal.h))

    if (Math.abs(shift) <= reach) {
      start += shift
      if (!closed) start = Math.max(0, Math.min(path.length, start))

      const at = path.at(start)
      const lateral = Math.hypot(at.x - front.x, at.y - front.z)

      if (lateral < 0.001) return { ...intent, s: start }

      // Keep the first Yard dash legible as the nose swings back onto the lane.
      reach = Math.min(reach, Math.max(routeDashLength, 2 * lateral))
    }
  }

  const end = closed ? start + path.length : path.length
  const join = Math.min(start + reach, end)
  const target = path.at(join)

  const dx = target.x - front.x,
    dy = target.y - front.z

  const approach = Math.hypot(dx, dy)

  return {
    ...intent,
    s: 0,
    closed: false,
    // Ground height on an entrance stair also depends on progress along the
    // original walk. The short approach has its own arc length.
    distanceAt: (d) =>
      d >= approach
        ? join + d - approach
        : start + (join - start) * (d / approach),
    path: {
      length: approach + end - join,
      at(d) {
        if (d >= approach) return path.at(join + d - approach)

        return {
          x: front.x + (dx * d) / approach,
          y: front.z + (dy * d) / approach,
        }
      },
    },
  }
}

function pastExit(path, backwards, front) {
  const end = backwards ? 0 : path.length
  const step = Math.min(0.1, path.length)
  const exit = path.at(end)
  const before = path.at(end + (backwards ? step : -step))

  return (
    (front.x - exit.x) * (exit.x - before.x) +
      (front.z - exit.y) * (exit.y - before.y) >=
    0
  )
}

export function selectedRoute(
  path,
  ground,
  kind,
  scale = 1,
  boundary,
  projectMarker = (p) => [p.x, p.z],
) {
  const line = selectionLine()

  line.name = 'selected-route'

  const station = kind === 'shuttle' || kind === 'van'
  const reach = (frontOffset[kind] ?? 0) * scale

  const noTravelRoute = new Set([
    'resting',
    'arrived',
    'closed',
    'offDuty',
    'offCampus',
    'boarding',
    'loading',
    'delivering',
    'sheltering',
    'packing',
  ])

  let lastPaused,
    lastAlong,
    lastX,
    lastY,
    lastStill,
    returning,
    lastStop,
    lastActivity,
    stop = null

  return {
    line,
    update(pose, _time, front, paused = false) {
      if (
        !pose ||
        pose.hidden ||
        pose.seated ||
        inReverse(pose.activity) ||
        (kind === 'rider' && !pose.route) ||
        (noTravelRoute.has(pose.activity) &&
          !(
            station &&
            pose.road &&
            ['boarding', 'loading', 'delivering'].includes(pose.activity)
          ))
      ) {
        line.visible = false

        return null
      }

      const start = pose.distance ?? 0
      const road = pose.road ?? path
      const end = pose.returning ? 0 : (pose.destinationAlong ?? path.length)
      const along = pose.roadAlong ?? start

      const x = front?.x ?? pose.x ?? 0,
        y = front?.z ?? pose.y ?? 0

      const target = pose.road ? serviceMarker(kind, pose)?.along : undefined
      const named = station || Boolean(pose.destination)
      const still = pose.speed === 0

      const remaining =
        pose.returning && !pose.road ? along : road.length - along

      // A through vehicle ends its trace as its nose reaches the exit. A
      // scheduled arrival may still have a stop ring for the next service.
      const nearExit =
        !road.closed &&
        remaining <= reach + 1e-8 &&
        !(station && !pose.terminal)

      if (
        nearExit &&
        (!front ||
          !reach ||
          pastExit(road, !pose.road && pose.returning, front))
      ) {
        line.visible = false

        return null
      }
      if (
        line.visible &&
        !nearExit &&
        lastPaused === paused &&
        returning === pose.returning &&
        lastActivity === pose.activity &&
        lastStop === target &&
        still === lastStill &&
        along === lastAlong &&
        x === lastX &&
        y === lastY
      )
        return named ? stop : null

      lastPaused = paused
      lastAlong = along
      lastX = x
      lastY = y
      lastStill = still
      lastStop = target
      lastActivity = pose.activity
      returning = pose.returning

      const first = path.at(start)

      const terminus = path.at(end),
        person =
          kind === 'student' ||
          kind === 'rider' ||
          kind === 'guest' ||
          pose.walkingHome

      const next =
        (station && !pose.terminal) || person ? [terminus.x, terminus.y] : null

      let intent = { path, s: start, closed: path.closed, next }

      if (person && !path.closed) {
        // The simulator already has the remaining walk in metres, including
        // its curved doorway approaches. Yard can draw that path directly.
        if (!returning && start >= end) {
          line.visible = false

          return null
        }

        const leg = {
          length: Math.abs(end - start),
          at: (d) => path.at(returning ? start - d : start + d),
        }

        intent = joinLane(
          { path: leg, s: 0, next },
          { x: pose.x ?? first.x, z: pose.y ?? first.y },
          0.8,
        )
      } else if (kind in frontOffset) {
        const backwards = !pose.road && returning

        const lane = backwards
          ? { length: road.length, at: (d) => road.at(road.length - d) }
          : road

        const centre =
          pose.roadAlong ?? (backwards ? road.length - start : start)

        const bumper = centre + reach
        const nose = lane.closed ? bumper : Math.min(lane.length, bumper)

        const stopAt =
          station && !pose.terminal ? (pose.road ? target : lane.length) : null

        intent = vehicleIntent(lane, nose, stopAt)
        if (kind === 'cycle' && pose.destinationAlong != null) {
          const end = pose.destinationAlong
          const leg = { length: end, at: (d) => lane.at(d) }

          if (nose >= end) {
            line.visible = false

            return null
          }

          intent = vehicleIntent(leg, nose, end)
        }
        // Scheduled campus poses stop at the centre of the vehicle. A Yard
        // stop ring marks the bumper, including its pitch and heading at rest.
        if (station && pose.road && intent.next)
          intent.next = parkedFront(lane.at(stopAt), kind, reach, ground)

        intent = joinLane(intent, front, reach, backwards ? -1 : 1)
      } else if (returning) {
        intent = {
          path: { length: start, at: (d) => path.at(start - d) },
          next,
        }
      }

      if (boundary && intent?.next && !contains(intent.next, boundary))
        intent.next = null

      const data = routeGeometry(intent, person, (x, y, d) => {
        const along = intent.distanceAt?.(d) ?? d
        const at = returning ? start - along : person ? start + along : along
        const step = kind === 'rider' ? stepHeight(pose.activity, at, end) : 0

        return ground(x, y, at) + step
      })

      const points =
        data && boundary
          ? clipRouteSegments(data.points, boundary)
          : data?.points

      line.visible = !!points?.length
      if (line.visible) drawSegments(line, points)

      const marker = data?.next?.p

      stop = marker ? projectMarker(marker) : null

      return named ? stop : null
    },
    dispose() {
      line.geometry.dispose()
    },
  }
}
