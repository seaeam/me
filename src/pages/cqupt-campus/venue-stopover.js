import { acceptsVisits, venueKind, venueOpen } from './venues'
import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'

// Only cross the facade at the same opening the building mesh uses.
export function venueStopover(arrival, visit, clear, crossesRoad, civil) {
  if (!visit) return null

  const start = [arrival.x, arrival.y]

  const lateral =
    (arrival.x - visit.door[0]) * visit.u[0] +
    (arrival.y - visit.door[1]) * visit.u[1]

  const corner = visit.local(lateral, -visit.run)

  const approach = [
    [start, visit.outside],
    [start, corner, visit.outside],
  ].find((points) => {
    const path = new Path(points, 0.15)

    if (
      path.length > 50 ||
      points.slice(1).some((p, i) => crossesRoad(points[i], p))
    )
      return false

    for (let d = 0; d < path.length; d += 0.5) {
      const p = path.at(d)

      if (!clear(p.x, p.y)) return false
    }

    return true
  })

  if (!approach) return null

  const route = new Path([...approach, visit.door, visit.local(0, 1)], 0.15)
  const gate = route.nearest(...visit.door)
  const dorm = venueKind(visit.place) === 'dorm'

  if (!dorm && !acceptsVisits(civil, visit.place, 1, gate / 1.3 / 15))
    return null

  let distance = 0

  return {
    arrival,
    open: (clock) => dorm || venueOpen(clock, visit.place, 1),
    step(dt, leaving, canStep) {
      const next = Math.min(
        route.length,
        Math.max(0, distance + (leaving ? -1 : 1) * dt * 1.3),
      )

      const p = route.at(next)
      const forward = next - gate
      const indoors = forward >= 0
      const home = next >= route.length

      const pose = {
        ...p,
        h: p.h + (leaving ? Math.PI : 0),
        route,
        distance: next,
        speed: next === distance ? 0 : 1.3,
        hidden: home,
        indoor: indoors ? visit.place.id : null,
        entrance: forward >= -visit.run ? visit.place.id : null,
        entranceDistance: visit.gate + forward,
        activity: home ? 'arrived' : leaving ? 'leave' : 'enter',
        venue: visit.place.name,
      }

      if (!canStep(pose)) return null

      distance = next

      return leaving && next === 0 ? arrival : pose
    },
  }
}
