import type { CampusBuilding } from '../../kernel/model-types'
import type { Footprint, Heading, Road } from './traffic-types'
import type { ClearWalk } from './visit-types'
import { bodiesMeet, roadBodySizes } from './traffic-bodies'
import { laneWithBays, surveyFrontages } from './roadside-stops'

export const parkingDwell = 18

interface Space {
  pose: Heading
  size: Footprint
  occupied: number
}

type Bay = ReturnType<typeof surveyFrontages>[number]
interface Option {
  space: Space
  bay: Bay
  lane?: Road
}

// Routes that approach the same kerb share its physical capacity. Keep
// half a metre between parked bumpers for pulling out of adjacent bays.
export function campusParking(buildings: CampusBuilding[], clear: ClearWalk) {
  const spaces: Space[] = []
  const options = new Map<Road, Option[]>()
  const size: Footprint = [roadBodySizes.car[0] + 0.25, roadBodySizes.car[1]]
  const window = 180

  function along(road: Road) {
    const choices: Option[] = []
    const seen = new Set<Space>()

    for (const bay of surveyFrontages(road, buildings, clear, true)) {
      const overlaps = spaces.filter((s) =>
        bodiesMeet(s.pose, s.size, bay.pose, size),
      )

      let space = overlaps[0]

      // Adjacent routes may sample the same physical berth at slightly
      // different chainages. A straddling car cannot use two bays at once.
      if (
        overlaps.length > 1 ||
        (space &&
          Math.hypot(space.pose.x - bay.pose.x, space.pose.y - bay.pose.y) >
            0.8)
      )
        continue
      if (!space) {
        space = { pose: bay.pose, size, occupied: 0 }
        spaces.push(space)
      }
      if (seen.has(space) || space.occupied >= window) continue

      seen.add(space)
      choices.push({ bay, space })
    }

    options.set(road, choices)

    return choices
  }

  return {
    reserve(road: Road, size: Footprint) {
      for (const s of road.stations ?? [])
        spaces.push({ pose: road.at(s.along), size, occupied: window })
    },
    assign(road: Road, driving: number) {
      // Even a driver who starts at this bay can return only after completing
      // the lane, the parking dwell and the off-map turnaround.
      const visits = Math.ceil(window / (driving + parkingDwell + 17))
      const service = visits * (parkingDwell + 3)
      let best: Option | undefined

      for (const choice of options.get(road) ?? along(road)) {
        if (choice.space.occupied + service > window) continue
        if (!best || choice.space.occupied < best.space.occupied) best = choice
      }

      if (!best) return

      best.space.occupied += service

      return (best.lane ??= laneWithBays(road, [best.bay], 'car'))
    },
  }
}
