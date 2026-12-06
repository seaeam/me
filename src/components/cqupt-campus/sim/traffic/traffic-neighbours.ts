import { TrafficGrid } from './traffic-grid'
import type { TrafficPoint } from './traffic-types'

interface Traveller {
  actor: { kind: string }
  pose: TrafficPoint & { hidden?: boolean }
}

// Vehicle predictions reach 32 metres; shoulder passing looks up to ten.
// Both lookups retain road priority when several candidates meet at once.
export function trafficNeighbours<T extends Traveller>(road: readonly T[]) {
  const mixed = new TrafficGrid<T>(40)
  const walking = new TrafficGrid<T>(10)
  const vehicles = new WeakMap<readonly T[], readonly T[]>()
  const priority = new Map(road.map((traveller, i) => [traveller, i]))

  function update(t: T) {
    if (t.pose.hidden) {
      mixed.remove(t)
      if (t.actor.kind === 'student') walking.remove(t)

      return
    }

    const order = priority.get(t)

    mixed.update(t, t.pose, order)
    if (t.actor.kind === 'student') walking.update(t, t.pose, order)
  }

  return {
    update,
    vehicles(p: TrafficPoint) {
      const nearby = mixed.near(p)
      let subset = vehicles.get(nearby)

      if (!subset) {
        subset = nearby.filter((t) => t.actor.kind !== 'student')
        vehicles.set(nearby, subset)
      }

      return subset
    },
    near: (p: TrafficPoint) => mixed.near(p),
    walkers: (p: TrafficPoint) => walking.near(p),
    *travellers() {
      for (const t of road) {
        yield t
        // A departure or detour is visible before the next traveller moves.
        update(t)
      }
    },
  }
}
