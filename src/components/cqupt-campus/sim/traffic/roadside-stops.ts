import type { CampusBuilding, CampusField } from '../../kernel/model-types'
import { nearbyFootprints, segmentDistance } from '../../kernel/footprint'
import { placeName } from '../../data/landmarks'
import type { Heading, Road } from './traffic-types'
import type { ClearWalk } from './visit-types'

const names = {
  delivery: ['装卸区', ' loading area'],
  cycle: ['自行车停放区', ' bicycle parking'],
  car: ['停车区', ' parking area'],
}

const approach = 16
const stand = 3
const offset = 4.2

// The delivery vehicle leaves its traffic lane for the frontage, straightens
// before unloading and merges back along the same side of the street.
function beside(road: Pick<Road, 'at'>, d: number, bay: number) {
  const p = road.at(d)
  const delta = d - bay
  const f = Math.max(0, 1 - Math.max(0, Math.abs(delta) - stand) / approach)
  const lateral = offset * f * f * (3 - 2 * f)
  const slope = (-Math.sign(delta) * 6 * offset * f * (1 - f)) / approach

  return {
    x: p.x - lateral * Math.sin(p.h),
    y: p.y + lateral * Math.cos(p.h),
    h: p.h + Math.atan(slope),
  }
}

interface Bay {
  place: CampusBuilding | CampusField
  along: number
  gap: number
  pose: Heading
}

const margin = approach + stand + 3

export function surveyFrontages(
  road: Road,
  places: readonly (CampusBuilding | CampusField)[],
  clear: ClearWalk,
  multipleBays = false,
) {
  const nearest = new Map<CampusBuilding | CampusField, Bay>()
  const bays: Bay[] = []

  const nearby = nearbyFootprints(
    places.filter((p) => p.name),
    24,
  )

  // Consecutive bay candidates examine overlapping integer metres of lane.
  // Actual vehicle poses still interpolate on the original continuous road.
  const metres: Heading[] = []
  const survey = { at: (d: number) => (metres[d] ??= road.at(d)) }

  for (let d = margin; d < road.length - margin; d += 2) {
    if (road.conflicts?.some((j) => Math.abs(j.distance - d) < margin)) continue

    const point = beside(survey, d, d)

    const cos = Math.cos(point.h),
      sin = Math.sin(point.h)

    let clearance: boolean | undefined

    for (const place of nearby(point.x, point.y)) {
      const box = place.box

      if (
        point.x < box.minX - 24 ||
        point.x > box.maxX + 24 ||
        point.y < box.minY - 24 ||
        point.y > box.maxY + 24
      )
        continue

      const side =
        (place.center[1] - point.y) * cos - (place.center[0] - point.x) * sin

      if (side < 0) continue

      const ring = place.rings[0]

      let gap = Infinity

      for (let i = 1; i < ring.length; i++)
        gap = Math.min(
          gap,
          segmentDistance(point.x, point.y, ring[i - 1], ring[i]),
        )

      if (
        gap > 24 ||
        gap < 1.8 ||
        (!multipleBays && gap >= (nearest.get(place)?.gap ?? Infinity))
      )
        continue

      if (clearance === undefined) {
        clearance = true
        for (let s = -margin; clearance && s <= margin; s++) {
          const p = beside(survey, d + s, d)

          clearance = clear(p.x, p.y, 1.5)
        }
      }
      if (clearance) {
        const bay = { place, along: d, gap, pose: point }

        if (multipleBays) bays.push(bay)
        else nearest.set(place, bay)
      }
    }
  }

  return (multipleBays ? bays : [...nearest.values()]).sort(
    (a, b) => a.gap - b.gap,
  )
}

export function laneWithBays(
  road: Road,
  bays: Bay[],
  use: keyof typeof names,
): Road {
  const stations = bays.map(({ place, along, pose }, i) => ({
    along,
    number: i + 1,
    station: {
      id: -(i + 1),
      name: placeName(place, 'zh') + names[use][0],
      english: placeName(place, 'en') + names[use][1],
      center: [pose.x, pose.y],
    },
  }))

  return {
    ...road,
    // Keep roadside furniture clear of the actual pull-in and merge curves.
    approaches: stations.map(({ along }) => {
      const points: [number, number][] = []

      for (let delta = -margin; delta <= margin; delta += 2) {
        const p = beside(road, along + delta, along)

        points.push([p.x, p.y])
      }

      return points
    }),
    stations,
    at(d) {
      const bay = stations.find((s) => Math.abs(s.along - d) < margin)

      return bay ? beside(road, d, bay.along) : road.at(d)
    },
  }
}

export function frontageLane(
  road: Road,
  places: readonly (CampusBuilding | CampusField)[],
  clear: ClearWalk,
  use: keyof typeof names,
): Road {
  const stops: Bay[] = []

  for (const bay of surveyFrontages(road, places, clear)) {
    if (stops.some((s) => Math.abs(s.along - bay.along) < 2 * margin)) continue

    stops.push(bay)
    if (stops.length === 2) break
  }

  return laneWithBays(
    road,
    stops.sort((a, b) => a.along - b.along),
    use,
  )
}
