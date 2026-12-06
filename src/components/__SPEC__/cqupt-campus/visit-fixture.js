import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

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
    fields: [],
    buildings: [place],
    elevation,
  })

  return { place, student: students.find((a) => a.visit) }
}
