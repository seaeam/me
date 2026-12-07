import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import {
  bodiesMeet,
  roadBodySizes,
} from '@/components/cqupt-campus/sim/traffic/traffic-bodies'
import type { exportCorridor } from './corridor'

export function observeNative(
  actors: CampusActor[],
  site: ReturnType<typeof exportCorridor>,
  start: number,
  duration: number,
) {
  const controller = trafficController(actors)

  const participants = actors.flatMap((a, i) => {
    const size = roadBodySizes[a.kind as keyof typeof roadBodySizes]

    return size ? [{ id: a.id, i, size, student: a.kind === 'student' }] : []
  })

  const contacts = new Set<string>()
  const busWaits = new Set<string>()
  const atStation = new Set<string>()
  const [x, y] = site.nodes.junction
  const stop = site.stations[0].pose

  const areas = [
    { name: 'junction', centre: site.nodes.junction, radius: 22 },
    { name: 'schoolCrossing', centre: site.nodes.schoolCrossing, radius: 15 },
    { name: 'towerCrossing', centre: site.nodes.towerCrossing, radius: 15 },
    { name: 'schoolDoor', centre: site.door.approach.at(-1)!, radius: 12 },
    { name: 'station32', centre: [stop.x, stop.y], radius: 15 },
  ]

  let frames = 0

  for (let tick = 0; tick <= 10 * (start + duration); tick++) {
    const t = tick / 10
    const poses = controller.at(t)

    if (t < start) continue

    frames++

    for (const area of areas) {
      const local = participants.filter(({ i }) => {
        const p = poses[i]

        return (
          !p.hidden &&
          !p.indoor &&
          Math.hypot(p.x - area.centre[0], p.y - area.centre[1]) <= area.radius
        )
      })

      for (const [j, a] of local.entries()) {
        for (const b of local.slice(j + 1)) {
          if (a.student && b.student) continue
          if (bodiesMeet(poses[a.i], a.size, poses[b.i], b.size))
            contacts.add(area.name + ' / ' + a.id + ' / ' + b.id)
        }
      }
    }

    for (const { id, i } of participants) {
      if (actors[i].kind !== 'shuttle') continue

      const p = poses[i]

      if (p.hidden) continue
      if (p.atStation?.id === 32) atStation.add(id)
      if (p.waitingFor && Math.hypot(p.x - x, p.y - y) <= 125)
        busWaits.add(id + ' -> ' + p.waitingFor)
    }
  }

  return {
    step: 0.1,
    areas,
    frames,
    contacts: [...contacts],
    atStation: [...atStation],
    busWaits: [...busWaits],
  }
}
