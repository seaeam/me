import type {
  CampusBuilding,
  CampusField,
  Elevation,
} from '@/components/cqupt-campus/kernel/model-types'
import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

// Named forecourts give the traffic-only map real origins and destinations.
export function roadsideGround(
  name: string,
  x: number,
  y: number,
): CampusField {
  return {
    kind: 'sport',
    frame: [
      [x - 2, y - 1],
      [x + 2, y - 1],
      [x + 2, y + 1],
      [x - 2, y + 1],
    ],
    id: name,
    name,
    center: [x, y],
    box: { minX: x - 2, minY: y - 1, maxX: x + 2, maxY: y + 1 },
    rings: [
      [
        [x - 2, y - 1],
        [x + 2, y - 1],
        [x + 2, y + 1],
        [x - 2, y + 1],
        [x - 2, y - 1],
      ],
    ],
  }
}

export function buildingFixture(
  properties: Partial<CampusBuilding> = {},
): CampusBuilding {
  return {
    name: '第二教学楼',
    id: 'hall',
    kind: 'building',
    height: 12,
    heightSource: 'illustrated',
    levels: 3,
    center: [56, 2],
    rings: [
      [
        [44, -12],
        [68, -12],
        [68, 16],
        [44, 16],
        [44, -12],
      ],
    ],
    box: { minX: 44, maxX: 68, minY: -12, maxY: 16 },
    ...properties,
  }
}

export function visitFixture(
  properties: Partial<CampusBuilding> = {},
  elevation: Elevation = () => 0,
) {
  const place = buildingFixture(properties)

  const students = makeTraffic({
    roads: [
      {
        kind: 'road',
        id: 'footway',
        use: 'footway',
        points: [
          [0, 0],
          [36, 0],
        ],
      },
    ],
    fields: [roadsideGround('活动场地', 0, 6)],
    buildings: [place],
    elevation,
  })

  const student = students.find((actor) => actor.visit)

  const isVisitor = (
    actor: CampusActor | undefined,
  ): actor is CampusActor &
    Required<Pick<CampusActor, 'visit' | 'service' | 'entryClock'>> =>
    Boolean(actor?.visit && actor.service && actor.entryClock != null)

  return {
    place,
    student,
    get visitor() {
      if (!isVisitor(student))
        throw new Error('Expected a visiting student in this fixture')

      return student
    },
  }
}
