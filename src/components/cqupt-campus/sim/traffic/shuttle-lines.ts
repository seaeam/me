import { approachDistance, exitDistance } from './junction-clearance'
import { BUS_LEN } from '@/pages/post/components/factory-yard/vendor/yard/models/vehicle-spec'
import type {
  Road,
  ServiceStop,
  ShuttleStation,
  Junction,
} from './traffic-types'
import type { Coordinate } from '../../kernel/geo-types'
import type { PublishedSection, ShuttleLink } from '../../kernel/model-types'

type Project = (point: Coordinate) => Coordinate

interface StationRoad extends Road {
  conflicts: readonly Junction[]
  stations?: ServiceStop[]
}

// Handheld CQUPT public route table, retrieved 2026-12-04. The map API uses
// AMap coordinates. These stop positions were converted from GCJ-02 to WGS84.
// https://be-prod.redrock.cqupt.edu.cn/schoolbus/map/line
const stops: [
  id: number,
  name: string,
  english: string,
  longitude: number,
  latitude: number,
][] = [
  [2, '崇文门', 'Chongwen Gate', 106.600608, 29.535965],
  [4, '腾飞门', 'Tengfei Gate', 106.601371, 29.538297],
  [
    6,
    '三四教/逸夫楼',
    'Teaching Buildings 3 and 4 / Yifu Building',
    106.604409,
    29.538213,
  ],
  [8, '留学生楼', 'International Student Residence', 106.606393, 29.537423],
  [10, '经管学院', 'School of Economics and Management', 106.607042, 29.537362],
  [12, '兴业苑六舍', 'Xingye Hall 6', 106.607669, 29.535795],
  [14, '明理苑1舍路口', 'Mingli Hall 1 Junction', 106.605568, 29.533919],
  [
    16,
    '千喜鹤食堂门口',
    'Qianxihe Dining Hall Entrance',
    106.605279,
    29.532913,
  ],
  [18, '物业管理中心', 'Property Services Centre', 106.605252, 29.53196],
  [20, '综合实验楼', 'Laboratory Complex', 106.602037, 29.52841],
  [22, '南部校区十字路口', 'South Campus Junction', 106.603244, 29.529617],
  [24, '宁静苑8舍', 'Ningjing Hall 8', 106.604395, 29.531241],
  [26, '樱花食堂', 'Sakura Dining Hall', 106.604533, 29.533038],
  [28, '大西北食堂', 'Daxibei Dining Hall', 106.6041, 29.533622],
  [30, '荷花池', 'Lotus Pond', 106.602573, 29.533388],
  [32, '重邮信科楼', 'Xinke Tower', 106.60059, 29.533949],
  [34, '北校门路口', 'North Gate Junction', 106.604389, 29.53951],
  [36, '国际学院', 'International College', 106.606324, 29.539014],
  [38, '后勤处路口', 'Logistics Office Junction', 106.603245, 29.531583],
  [40, '南部校区80栋', 'South Campus Building 80', 106.603288, 29.527047],
]

const lines = [
  [2, 4, 6, 8, 10, 12, 14, 16, 18],
  [20, 22, 24, 26, 28, 30, 32, 2, 4, 6, 34, 36, 10, 12, 14, 16, 18],
  [6, 4, 2, 32, 30, 38, 22, 20],
  [40, 38, 30, 32, 2, 4],
]

// Surveyed road vertices shared by the gate-to-gate sections in this model.
const tengfeiEnd: Coordinate = [106.6007615, 29.5388111]
const chongwenApproach: Coordinate = [106.6009265, 29.535679]
const chongwenEnd: Coordinate = [106.6003342, 29.5358916]
const tengfeiApproach: Coordinate = [106.6017899, 29.538272]

const tengfei: Coordinate[] = [
  tengfeiApproach,
  [106.6013501, 29.5382749],
  [106.6013575, 29.5387941],
  tengfeiEnd,
]

const north: Coordinate[] = [
  ...[...tengfei].reverse(),
  [106.6031783, 29.5382628],
  [106.6044715, 29.5382543],
  [106.6044335, 29.5395504],
  [106.6044314, 29.5396232],
]

// These two public stop pairs use opposite sides of the northern teaching
// block. The remaining mapped streets take the shuttle back to North Gate.
const northBlock: Coordinate[] = [
  north[north.length - 1],
  north[north.length - 2],
  north[north.length - 3],
  [106.6044422, 29.5373681],
  [106.6060521, 29.5373929],
  [106.6062002, 29.5373952],
  [106.606286, 29.5373951],
  [106.6063723, 29.537395],
  [106.6063846, 29.5387787],
  [106.606541, 29.5387713],
  [106.6061291, 29.5394642],
  [106.6057068, 29.5395829],
  north[north.length - 2],
  north[north.length - 1],
]

const gateRoad: Coordinate[] = [
  chongwenEnd,
  chongwenApproach,
  [106.6009316, 29.5358928],
  [106.6014891, 29.5366531],
  [106.6017685, 29.5371617],
  [106.6017792, 29.5373975],
  [106.6017899, 29.5377429],
  ...tengfei,
]

const xinke: Coordinate[] = [
  chongwenEnd,
  chongwenApproach,
  [106.6007087, 29.5350763],
  [106.600599, 29.5347726],
  [106.6005964, 29.5346502],
  [106.6005911, 29.5344017],
  [106.6005687, 29.5333594],
  [106.6005613, 29.5330163],
  [106.5998085, 29.5330062],
  [106.599536, 29.5329985],
  [106.5993904, 29.5329912],
]

// Enter at the west end of the Xinke road and leave by the south-west gate.
// The two public stops share the north–south street through the junction.
const southCampus: Coordinate[] = [
  ...xinke.slice(-4).reverse(),
  [106.6005561, 29.532775],
  [106.6006298, 29.5323666],
  [106.6006549, 29.532319],
  [106.6006906, 29.5322852],
  [106.6007394, 29.5322547],
  [106.6007959, 29.5322396],
  [106.6009742, 29.5322214],
  [106.602571, 29.5322417],
  [106.6032789, 29.532242],
  [106.6032712, 29.5304998],
  [106.6032676, 29.5297081],
  [106.6019541, 29.5296804],
  [106.6012057, 29.5296646],
  [106.6011969, 29.529688],
  [106.6011799, 29.5297077],
  [106.6011565, 29.5297215],
  [106.6011293, 29.529728],
  [106.601101, 29.5297266],
  [106.6010749, 29.5297173],
  [106.6010533, 29.5297009],
  [106.6010391, 29.5296792],
  [106.600987, 29.5297331],
  [106.6009582, 29.5297896],
  [106.6008074, 29.5300814],
  [106.6007382, 29.5300869],
]

export function publishedSections(
  local: Project,
  lines: ShuttleStation[][],
  roads: readonly { points: Coordinate[] }[],
): PublishedSection[] {
  const vertices = new Set(
    roads.flatMap((r) => r.points.map((p) => p.join(','))),
  )

  const sections: [number, Coordinate[], ...number[]][] = [
    [1, gateRoad, 2, 4],
    [2, north, 4, 6, 34],
    [3, xinke, 2, 32],
    [4, [...xinke].reverse(), 32, 2],
    [1, northBlock, 6, 8],
    [2, [...northBlock].reverse(), 34, 36],
    [3, southCampus, 38, 22],
  ]

  return sections
    .map(([lineNumber, points, ...ids]) => ({
      lineNumber,
      fullLine: lines[lineNumber - 1],
      sharedGate: points[0] === points.at(-1),
      points: points.map(local),
      stations: lines[lineNumber - 1].filter((s) => ids.includes(s.id)),
    }))
    .filter((section) => section.points.every((p) => vertices.has(p.join(','))))
}

// A published point can be in a gate plaza or at the centre of a junction.
// Match a straight kerb on the approach and keep the whole bus out of the crossing.
export function shuttleRoads(
  network: { lane(points: Coordinate[], shuttle: boolean): StationRoad },
  section: PublishedSection,
) {
  function side(points: Coordinate[], stations: ShuttleStation[]) {
    const lane = network.lane(points, true)

    lane.stations = []
    for (const [i, station] of stations.entries()) {
      let nearest = 32
      let along
      const start = (lane.stations.at(-1)?.along ?? 0) + 12

      for (let d = start; d <= lane.length - 12; d++) {
        const p = lane.at(d)

        const distance = Math.hypot(
          station.center[0] - p.x,
          station.center[1] - p.y,
        )

        if (
          distance >= nearest ||
          lane.conflicts.some(
            ({ distance }) =>
              d > distance - approachDistance(BUS_LEN / 2) &&
              d < distance + exitDistance(BUS_LEN / 2),
          )
        )
          continue

        const straight = [-6, 6].every((span) => {
          const end = lane.at(d + span)

          return (
            Math.hypot(
              end.x - p.x - span * Math.cos(p.h),
              end.y - p.y - span * Math.sin(p.h),
            ) < 0.25
          )
        })

        if (!straight) continue

        nearest = distance
        along = d
      }

      if (along == null) return null

      lane.stations.push({ station, number: i + 1, along })
    }

    return lane
  }

  const outbound = side(section.points, section.stations)

  const inbound = side(
    [...section.points].reverse(),
    [...section.stations].reverse(),
  )

  return outbound && inbound ? ([outbound, inbound] as const) : null
}

export function publishedShuttleLines(local: Project): ShuttleStation[][] {
  const byId = new Map(
    stops.map(([id, name, english, lon, lat]) => [
      id,
      { id, name, english, center: local([lon, lat]) },
    ]),
  )

  return lines.map((ids) =>
    ids.map((id) => {
      const station = byId.get(id)

      if (!station) throw new Error('Unknown published shuttle station ' + id)

      return station
    }),
  )
}

export function shuttleItinerary(
  stations: readonly Pick<ShuttleStation, 'id'>[],
  links: readonly ShuttleLink[],
) {
  const paths = []

  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1].id,
      b = stations[i].id

    const link = links.find(
      ({ from, to }) => (from === a && to === b) || (from === b && to === a),
    )

    if (link)
      paths.push(link.from === a ? link.points : [...link.points].reverse())
  }

  return paths
}
