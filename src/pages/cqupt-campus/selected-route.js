import { clipRouteSegments } from './route-boundary'
import { contains } from './model'
import { frontOffset, parkedFront } from './actor-model'
import { stepHeight } from './shuttle-stop'
import {
  selectionLine,
  drawSegments,
  routeGeometry,
  walkingIntent,
  vehicleIntent,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'

// Yard tracks the nose on the lane. A campus vehicle rotates about its
// centre, so on a bend or slope its rendered bumper can be off that line.
function joinLane(intent, front, reach) {
  const { path, s, closed } = intent
  const end = closed ? s + path.length : path.length

  if (!front) return intent

  const nominal = path.at(s)

  if (Math.hypot(front.x - nominal.x, front.z - nominal.y) < 0.001)
    return intent

  const join = Math.min(s + reach, end)
  const target = path.at(join)

  const dx = target.x - front.x,
    dy = target.y - front.z

  const approach = Math.hypot(dx, dy)

  return {
    ...intent,
    s: 0,
    closed: false,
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

export function selectedRoute(path, ground, kind, scale = 1, boundary) {
  const line = selectionLine()
  const station = kind === 'shuttle' || kind === 'van'
  const reach = (frontOffset[kind] ?? 0) * scale

  // Sample the centre of each bend once. Collinear points collapse to the
  // actual destination, just as a Yard walk has only its pending walk steps.
  const waypoints = []

  if (!path.closed && ['student', 'runner', 'player', 'rider'].includes(kind)) {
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
  ])

  let lastTime = -Infinity,
    lastPaused,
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
    update(pose, time, front, paused = false, zoom = 1) {
      if (
        !pose ||
        pose.hidden ||
        pose.seated ||
        (kind === 'rider' && !pose.route) ||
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

      const start = pose.distance ?? 0
      const road = pose.road ?? path
      const end = pose.returning ? 0 : path.length
      const along = pose.roadAlong ?? start

      const x = front?.x ?? pose.x ?? 0,
        y = front?.z ?? pose.y ?? 0

      const still = pose.speed === 0

      const moved = Math.max(
        Math.abs(along - lastAlong),
        Math.hypot(x - lastX, y - lastY),
      )

      // Tiny shifts at overview scale can wait for Yard's next route refresh.
      // A close-up tracks the interpolated feet or bumper as soon as it moves.
      const subpixel = !still && moved * zoom < 0.35 && time - lastTime < 0.25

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
        lastStop === pose.nextStopAlong &&
        still === lastStill &&
        (moved === 0 || subpixel)
      )
        return stop

      lastPaused = paused
      lastAlong = along
      lastX = x
      lastY = y
      lastStill = still
      lastStop = pose.nextStopAlong
      lastActivity = pose.activity
      lastTime = time
      returning = pose.returning

      const first = path.at(start)

      const terminus = path.at(end),
        person = kind === 'student' || kind === 'rider' || pose.walkingHome

      const next =
        (station && !pose.terminal) || person ? [terminus.x, terminus.y] : null

      let intent = { path, s: start, closed: path.closed, next }

      if (person && !path.closed) {
        const pending = returning
          ? waypoints.filter((p) => p.distance < start - 0.01).reverse()
          : waypoints.filter((p) => p.distance > start + 0.01)

        intent = walkingIntent(pose.x ?? first.x, pose.y ?? first.y, pending)
      } else if (kind in frontOffset) {
        const backwards = !pose.road && returning

        const lane = backwards
          ? { length: road.length, at: (d) => road.at(road.length - d) }
          : road

        const centre =
          pose.roadAlong ?? (backwards ? road.length - start : start)

        const bumper = centre + reach
        const nose = lane.closed ? bumper : Math.min(lane.length, bumper)
        let target = null

        if (station && !pose.terminal)
          target = pose.road ? pose.nextStopAlong : lane.length

        intent = vehicleIntent(lane, nose, target)
        // Scheduled campus poses stop at the centre of the vehicle. A Yard
        // stop ring marks the bumper, including its pitch and heading at rest.
        if (pose.road && intent.next)
          intent.next = parkedFront(lane.at(target), kind, reach, ground)

        intent = joinLane(intent, front, reach)
      } else if (returning) {
        intent = {
          path: { length: start, at: (d) => path.at(start - d) },
          next,
        }
      }

      const data = routeGeometry(intent, person, (x, y, d) => {
        const at = returning ? start - d : person ? start + d : d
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

      stop =
        station &&
        marker &&
        (!boundary || contains([marker.x, marker.z], boundary))
          ? [marker.x, marker.z]
          : null

      return stop
    },
    dispose() {
      line.geometry.dispose()
    },
  }
}
