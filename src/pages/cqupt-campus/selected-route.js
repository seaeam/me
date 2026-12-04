import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import {
  selectionLine,
  drawSegments,
  routeDashes,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'
import { ring } from '../post/components/factory-yard/vendor/yard/world/ground'

export function selectedRoute(path, ground, kind) {
  const line = selectionLine()
  const station = kind === 'shuttle' || kind === 'van'
  const destination = station || kind === 'student'
  let lastTime = -Infinity
  let returning
  let stop = null

  return {
    line,
    update(pose, time) {
      if (
        !pose ||
        pose.seated ||
        kind === 'rider' ||
        (kind === 'student' && pose.activity === 'resting')
      ) {
        line.visible = false

        return null
      }
      if (
        line.visible &&
        returning === pose.returning &&
        time - lastTime < 0.25
      )
        return stop

      lastTime = time
      returning = pose.returning

      const start = pose.distance ?? 0
      const end = returning ? 0 : path.length
      const distance = path.closed ? path.length : Math.abs(end - start)
      const first = path.at(start)

      const dx = (pose.x ?? first.x) - first.x,
        dy = (pose.y ?? first.y) - first.y

      const vertex = (ahead) => {
        const d = start + (returning ? -ahead : ahead)
        const p = path.at(d)
        // A walker may have stepped aside. Start at their feet and rejoin the path.
        const offset = Math.max(0, 1 - ahead / 2)

        const x = p.x + dx * offset,
          y = p.y + dy * offset

        return W(x, y, ground(x, y, d) + 0.24)
      }

      const segments = routeDashes(distance, vertex)

      stop = null
      if (destination || pose.walkingHome) {
        const { x, y } = path.at(end)

        for (const v of ring(x, y, station ? 3.2 : 1.1, 0, 32)) {
          v.y = ground(v.x, v.z, end) + 0.24
          v.toArray(segments, segments.length)
        }

        if (station) stop = [x, y]
      }

      line.visible = segments.length > 0
      if (line.visible) drawSegments(line, segments)

      return stop
    },
    dispose() {
      line.geometry.dispose()
    },
  }
}
