import type { Coordinate } from '../../kernel/geo-types'
import type { CampusBuilding } from '../../kernel/model-types'

interface LayoutOptions {
  levels: number
  kind: string
  distinct: boolean
  marketLevel?: number
  opening?: Coordinate[]
  entranceServices: string[]
}

type FurnishRoom<Room> = (
  kind: string,
  facility: string | undefined,
  services: string[],
  opening?: Coordinate[],
  level?: number,
) => Room

// Unlabelled buildings can share the whole typical floor. Named floors, ground
// services and a mezzanine cutout each need their own layout.
export function buildingFloorPlan<Room extends object>(
  place: CampusBuilding,
  {
    levels,
    kind,
    distinct,
    marketLevel,
    opening,
    entranceServices,
  }: LayoutOptions,
  furnish: FurnishRoom<Room>,
) {
  const [firstFloor, upperFloor] = place.sportsFloors ?? [
    place.groundFloorUse ?? kind,
    kind,
  ]

  const floorServices = place.floorServices ?? []

  const typical = distinct
    ? undefined
    : furnish(upperFloor, undefined, floorServices, opening, 2)

  const teachingLevel = place.teachingLevel ?? 1

  const groundFacility =
    marketLevel === 1
      ? 'shop'
      : (place.groundDiningUnit ??
        (place.name === '重庆邮电大学雨红莲' ? 'event-exhibit' : undefined) ??
        (place.name === '宜伦楼' ? 'tutorial-reception' : undefined) ??
        (kind === 'clinic' ? 'clinic-reception' : undefined) ??
        (teachingLevel === 1 ? place.teachingFacility : undefined) ??
        place.floorFacilities?.[1])

  const services = [...entranceServices, ...floorServices]

  const ground =
    !typical ||
    opening ||
    groundFacility ||
    services.length ||
    firstFloor !== upperFloor
      ? furnish(firstFloor, groundFacility, services)
      : typical

  const rooms = Array.from({ length: levels }, (_, floor) => {
    const level = floor + 1

    const facility =
      place.name === '莘莘美食城' && level === 3
        ? 'food-street'
        : floor > 0 && level === teachingLevel
          ? (place.teachingFacility ?? place.floorFacilities?.[level])
          : place.floorFacilities?.[level]

    const room =
      floor === 0
        ? ground
        : facility || !typical
          ? furnish(
              upperFloor,
              facility,
              floorServices,
              level === 3 ? opening : undefined,
              level,
            )
          : typical

    return { facility, room }
  })

  return { ground, rooms, teachingLevel }
}
