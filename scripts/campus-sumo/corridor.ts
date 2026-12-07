import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { CampusModel } from '@/components/cqupt-campus/kernel/model-types'
import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { roadWidth } from '@/components/cqupt-campus/kernel/footprint'
import {
  approachDistance,
  exitDistance,
} from '@/components/cqupt-campus/sim/traffic/junction-clearance'
import { standstillGap } from '@/components/cqupt-campus/sim/traffic/car-following'
import { shuttleDwell } from '@/components/cqupt-campus/sim/traffic/shuttle-stop'
import { roadBodySizes } from '@/components/cqupt-campus/sim/traffic/traffic-bodies'

export function exportCorridor(campus: CampusModel, actors: CampusActor[]) {
  const road = (id: string) => {
    const found = campus.roads.find((r) => r.id === id)

    if (!found) throw new Error('Missing mapped campus road ' + id)

    return found
  }

  const main = road('way/132725671#1')
  const branch = road('way/273472276#1')
  const school = road('way/1164329073#1')
  const tower = road('way/1164329072#1')

  const schoolDoor = actors.find(
    (a) => a.visit?.place.id === 'way/483840017',
  )?.visit

  const section = campus.shuttleSections.find(
    (s) => s.lineNumber === 3 && s.stations.some((stop) => stop.id === 32),
  )

  if (!schoolDoor || !section)
    throw new Error('Missing campus entrance or service')

  // The model stores both kerbs on the corresponding forward and reverse runs.
  const stations = [false, true].map((inbound) => {
    const run = actors.find(({ lineNumber, path }) => {
      if (
        lineNumber !== 3 ||
        !path?.stations?.some((s) => s.station?.id === 32)
      )
        return false

      const startsInSouth = path.at(0).y > path.at(path.length).y

      return startsInSouth === inbound
    })

    const stop = run?.path?.stations?.find((s) => s.station?.id === 32)

    if (!run?.path || !stop?.station)
      throw new Error('Missing directional berth')

    return {
      id: stop.station.id,
      name: stop.station.name,
      pose: run.path.at(stop.along),
    }
  })

  // Sample well inside each straight arm. Actors can turn or disappear at the
  // next junction outside the selected corridor.
  const inset = (end: Coordinate, next: Coordinate): Coordinate => [
    end[0] + 0.18 * (next[0] - end[0]),
    end[1] + 0.18 * (next[1] - end[1]),
  ]

  const nodes = {
    north: inset(section.points[1], section.points[2]),
    schoolCrossing: school.points.at(-1)!,
    bend: section.points[3],
    junction: branch.points[0],
    towerCrossing: tower.points.at(-1)!,
    south: inset(section.points[6], section.points[5]),
    west: inset(branch.points[1], branch.points[0]),
    schoolFoot: school.points[0],
    towerFoot: tower.points[0],
  }

  const [out, back] = stations.map((s) => s.pose)

  // SUMO offsets the centre by half the lane width. Use the measured
  // directional lane spacing; the illustrated road surface has its own width.
  const laneSpacing = Math.abs(
    (back.y - out.y) * Math.cos(out.h) - (back.x - out.x) * Math.sin(out.h),
  )

  return {
    stopLine: approachDistance(0),
    rearClearance: exitDistance(0),
    laneSpacing,
    nodes,
    sources: [main.id, branch.id, school.id, tower.id],
    door: {
      building: schoolDoor.place.name,
      approach: schoolDoor.approach,
      id: schoolDoor.place.id,
    },
    stations,
    roadWidth: roadWidth(main.use),
    footWidth: roadWidth(school.use),
    sizes: roadBodySizes,
    standstillGap,
    dwell: shuttleDwell,
  }
}
