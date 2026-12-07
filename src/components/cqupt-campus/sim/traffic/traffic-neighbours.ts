import { TrafficGrid } from './traffic-grid'
import type { TrafficPoint } from './traffic-types'

interface Traveller {
  actor: { kind: string }
  pose: TrafficPoint & { hidden?: boolean }
}

// Vehicle predictions reach 32 metres; shoulder passing looks up to ten.
// Both lookups retain road priority when several candidates meet at once.
export function trafficNeighbours<T extends Traveller>(road: readonly T[]) {
  const distantWalkers = new TrafficGrid<T>(40)
  const motors = new TrafficGrid<T>(40)
  const walking = new TrafficGrid<T>(10)
  const drivers = road.filter((t) => t.actor.kind !== 'student')
  const exits = new WeakMap<readonly T[], readonly T[]>()

  const combinations = new WeakMap<
    readonly T[],
    { vehicles: readonly T[]; members: readonly T[] }
  >()

  const priority = new Map(road.map((traveller, i) => [traveller, i]))

  function update(t: T) {
    const pedestrian = t.actor.kind === 'student'
    const fullRange = pedestrian ? distantWalkers : motors

    if (t.pose.hidden) {
      fullRange.remove(t)
      if (pedestrian) walking.remove(t)

      return
    }

    const order = priority.get(t)

    fullRange.update(t, t.pose, order)
    if (pedestrian) walking.update(t, t.pose, order)
  }

  function nearby(p: TrafficPoint, walkers: readonly T[]) {
    const vehicles = motors.near(p)

    if (!vehicles.length) return walkers
    if (!walkers.length) return vehicles

    const previous = combinations.get(walkers)

    if (previous?.vehicles === vehicles) return previous.members

    const members = [...walkers, ...vehicles].sort(
      (a, b) => priority.get(a)! - priority.get(b)!,
    )

    combinations.set(walkers, { vehicles, members })

    return members
  }

  return {
    update,
    atExit(p: TrafficPoint) {
      const walkers = walking.near(p)
      let candidates = exits.get(walkers)

      if (!candidates) {
        // A distant bus can be scheduled to stop in this exit before our
        // tail clears it. Walkers occupy the exit only with their bodies.
        candidates = [...walkers, ...drivers].sort(
          (a, b) => priority.get(a)! - priority.get(b)!,
        )
        exits.set(walkers, candidates)
      }

      return candidates
    },
    // Footsteps need only nearby shoulders, but a moving vehicle can still
    // hold a reservation at the other end of the crossing horizon.
    contacts: (p: TrafficPoint) => nearby(p, walking.near(p)),
    near: (p: TrafficPoint) => nearby(p, distantWalkers.near(p)),
    vehicles: (p: TrafficPoint) => motors.near(p),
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
