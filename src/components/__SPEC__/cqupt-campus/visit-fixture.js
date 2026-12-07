import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

// Named forecourts give the traffic-only map real origins and destinations.
export function roadsideGround(name, x, y) {
  return {
    kind: 'sport',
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

export function visitFixture(properties = {}, elevation = () => 0) {
  const place = {
    name: '第二教学楼',
    id: 'hall',
    kind: 'building',
    height: 12,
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

  const students = makeTraffic({
    roads: [
      {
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

  return { place, student: students.find((a) => a.visit) }
}
