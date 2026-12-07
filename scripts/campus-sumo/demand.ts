import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type {
  CampusActor,
  CampusPose,
} from '@/components/cqupt-campus/sim/traffic/actor-types'
import { bodiesMeet } from '@/components/cqupt-campus/sim/traffic/traffic-bodies'
import { junctionReservations } from '@/components/cqupt-campus/sim/traffic/junction-clearance'
import type { exportCorridor } from './corridor'

type Corridor = ReturnType<typeof exportCorridor>
type Boundary = 'north' | 'west' | 'south'
type Site = 'schoolCrossing' | 'towerCrossing' | 'door'

interface Trip {
  actor: string
  kind: string
  from: Boundary
  to: Boundary
  depart: number
  speed: number
  cruise: number
  station?: number
  parking?: {
    name: string
    slot: number
    x: number
    y: number
    h: number
    duration: number
  }[]
}

interface Walk {
  actor: string
  site: Site
  forward: boolean
  time: number
}

function gate(point: Coordinate, toward: Coordinate, width: number) {
  const dx = toward[0] - point[0],
    dy = toward[1] - point[1]

  const length = Math.hypot(dx, dy)

  const x = dx / length,
    y = dy / length

  return (p: CampusPose, q: CampusPose) => {
    if (
      Math.abs(q.x - point[0]) > width + 3 ||
      Math.abs(q.y - point[1]) > width + 3
    )
      return
    if (p.hidden || q.hidden || Math.hypot(p.x - q.x, p.y - q.y) > 4) return

    const before = (p.x - point[0]) * x + (p.y - point[1]) * y
    const after = (q.x - point[0]) * x + (q.y - point[1]) * y

    if (
      before < 0 === after < 0 ||
      Math.abs((q.y - point[1]) * x - (q.x - point[0]) * y) > width
    )
      return

    return { forward: after > before, fraction: before / (before - after) }
  }
}

export function collectDemand(c: Corridor, actors: CampusActor[]) {
  const n = c.nodes

  const boundaries = {
    north: gate(n.north, n.schoolCrossing, 3.5),
    south: gate(n.south, n.towerCrossing, 3.5),
    west: gate(n.west, n.junction, 3.5),
  }

  const [toe, door] = c.door.approach.slice(-2)
  const middle: Coordinate = [(toe[0] + door[0]) / 2, (toe[1] + door[1]) / 2]

  const crossings = {
    schoolCrossing: gate(n.schoolCrossing, n.schoolFoot, 5),
    towerCrossing: gate(n.towerCrossing, n.towerFoot, 5),
    door: gate(middle, door, 1.5),
  }

  const start = 35,
    duration = 180,
    step = 0.5

  const vehicles: Trip[] = []
  const walks: Walk[] = []
  const slots: CampusPose[] = []

  for (const actor of actors) {
    const walking = actor.kind === 'student'

    if (!walking && !['car', 'shuttle', 'cycle', 'van'].includes(actor.kind))
      continue

    const sites: Site[] = ['schoolCrossing', 'towerCrossing']

    if (actor.visit?.place.id === c.door.id) sites.push('door')

    let entry: Omit<Trip, 'to'> | undefined
    let p = actor.pose(start)

    // Finish trips already admitted by the cut-off, including a full stop.
    for (
      let t = start + step;
      t <= start + duration + (walking ? 0 : 110);
      t += step
    ) {
      const q = actor.pose(t)

      if (walking) {
        for (const site of sites) {
          const event = crossings[site](p, q)

          if (event)
            walks.push({
              actor: actor.id,
              site,
              forward: event.forward,
              time: t - step + step * event.fraction - start,
            })
        }
      } else {
        if (entry && q.activity === 'parkedCar' && q.atStation) {
          entry.parking ??= []
          if (p.activity !== 'parkedCar' || !entry.parking.length) {
            // Group overlapping parked bodies, not buildings. Two separate
            // marked bays at one building can admit two vehicles at once.
            let slot = slots.findIndex((s) =>
              bodiesMeet(s, c.sizes.car, q, c.sizes.car),
            )

            if (slot === -1) {
              slot = slots.length
              slots.push(q)
            }

            entry.parking.push({
              slot,
              name: q.atStation.name,
              x: q.x,
              y: q.y,
              h: q.h,
              duration: 0,
            })
          }

          entry.parking[entry.parking.length - 1].duration += step
        }
        if (entry && q.atStation?.id === 32) entry.station = q.atStation.id

        for (const boundary of Object.keys(boundaries) as Boundary[]) {
          const event = boundaries[boundary](p, q)

          if (!event) continue

          const time = t - step + step * event.fraction - start

          if (event.forward && time <= duration) {
            entry = {
              actor: actor.id,
              kind: actor.kind,
              from: boundary,
              depart: time,
              speed: q.speed,
              cruise: actor.cruise ?? q.speed,
            }
          } else if (!event.forward && entry) {
            if (entry.from !== boundary)
              vehicles.push({ ...entry, to: boundary })

            entry = undefined
          }
        }
      }

      p = q
    }

    if (entry) throw new Error('Unfinished planned trip for ' + actor.id)
  }

  vehicles.sort((a, b) => a.depart - b.depart)

  const byId = new Map(actors.map((a) => [a.id, a]))
  const key = n.junction.join(',')

  const movements = vehicles.map((v) => {
    const actor = byId.get(v.actor)!
    const pose = actor.pose(start + v.depart)
    const path = pose.road ?? actor.path
    const gate = path?.junctions?.find((j) => j.key === key)

    if (!path || !gate)
      throw new Error('Missing production junction: ' + v.actor)

    return { path, gate, size: c.sizes[v.kind as keyof typeof c.sizes] }
  })

  const reservations = junctionReservations([], bodiesMeet)

  const conflicts = movements.map((m, i) =>
    movements.flatMap((other, j) =>
      i !== j &&
      m.gate.movement !== other.gate.movement &&
      reservations.intersects(m.path, m.gate, m.size, other)
        ? [j]
        : [],
    ),
  )

  return {
    start,
    duration,
    vehicles,
    conflicts,
    walks: walks.sort((a, b) => a.time - b.time),
  }
}
