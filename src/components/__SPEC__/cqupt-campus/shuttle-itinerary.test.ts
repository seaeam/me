// @vitest-environment jsdom
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { ShuttleLink } from '@/components/cqupt-campus/kernel/model-types'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { occupies } from '@/components/cqupt-campus/kernel/clearance'
import { segmentDistance } from '@/components/cqupt-campus/kernel/footprint'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const data = (name: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

it('四条全线图的每对相邻站都沿地图机动车道相接，返程逐段反向', async () => {
  const { shuttleItinerary } =
    await import('@/components/cqupt-campus/sim/traffic/shuttle-lines')

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const roads = campus.roads.filter((r) =>
    ['residential', 'service', 'unclassified'].includes(r.use!),
  )

  for (const line of campus.shuttleLines) {
    const segments = shuttleItinerary(line, campus.shuttleLinks)
    const back = shuttleItinerary([...line].reverse(), campus.shuttleLinks)

    expect(segments).toHaveLength(line.length - 1)
    expect(back).toEqual([...segments].reverse().map((p) => [...p].reverse()))
    for (const [i, path] of segments.entries()) {
      expect(path.length).toBeGreaterThan(1)
      if (i) expect(path[0]).toEqual(segments[i - 1].at(-1))

      for (const [stop, p] of [
        [line[i], path[0]],
        [line[i + 1], path.at(-1)],
      ] as const)
        expect(
          Math.hypot(stop.center[0] - p![0], stop.center[1] - p![1]),
        ).toBeLessThan(20)

      for (let j = 1; j < path.length; j++) {
        const a = path[j - 1],
          b = path[j]

        const length = Math.hypot(b[0] - a[0], b[1] - a[1])

        const distance = (p: Coordinate, q: Coordinate) =>
          Math.hypot(p[0] - q[0], p[1] - q[1])

        const onRoad = roads.some((r) =>
          r.points.some((v, k) => {
            if (!k) return false

            const u = r.points[k - 1],
              d = distance(u, v)

            return [a, b].every(
              (p) => distance(p, u) + distance(p, v) - d < 0.001,
            )
          }),
        )

        expect(onRoad).toBe(true)
        for (let d = 0; d < length; d += 2) {
          const p = [
            a[0] + ((b[0] - a[0]) * d) / length,
            a[1] + ((b[1] - a[1]) * d) / length,
          ]

          expect(campus.buildings.some((wall) => occupies(p, wall))).toBe(false)
        }
      }
    }
  }
})

it('缺少一段道路时断开该段，离开站点图后清除引导线', async () => {
  const { shuttleItinerary } =
    await import('@/components/cqupt-campus/sim/traffic/shuttle-lines')

  const { shuttleRouteLayer } =
    await import('@/components/cqupt-campus/renderer/shuttle-route-layer')

  const stations = [1, 2, 3, 4].map((id) => ({ id }))

  const links: ShuttleLink[] = [
    {
      from: 1,
      to: 2,
      points: [
        [0, 0],
        [0, 12],
        [12, 12],
      ],
    },
    {
      from: 3,
      to: 4,
      points: [
        [40, 12],
        [50, 12],
      ],
    },
  ]

  const paths = shuttleItinerary(stations, links)
  const layer = shuttleRouteLayer((x, y) => x * 0.05 + y * 0.1)

  try {
    layer.show(paths)
    expect(layer.line.visible).toBe(true)

    const attr = layer.line.geometry.attributes.instanceStart

    for (let i = 0; i < attr.count; i++) {
      const x = attr.getX(i),
        z = attr.getZ(i)

      expect(x <= 12.001 || x >= 39.999).toBe(true)
      expect(attr.getY(i)).toBeCloseTo(x * 0.05 + z * 0.1 + 0.24, 4)
    }

    layer.show([])
    expect(layer.line.visible).toBe(false)
  } finally {
    layer.line.geometry.dispose()
  }
})

it('全线图经过连续站点时延续 Yard 的虚线间距，只在道路断开处重新起笔', async () => {
  const { shuttleRouteLayer } =
    await import('@/components/cqupt-campus/renderer/shuttle-route-layer')

  const layer = shuttleRouteLayer(() => 0)

  try {
    layer.show([
      [
        [0, 0],
        [1.9, 0],
      ],
      [
        [1.9, 0],
        [4.1, 0],
      ],
      [
        [4.1, 0],
        [7, 0],
      ],
      [
        [10, 0],
        [12, 0],
      ],
    ])

    const { instanceStart, instanceEnd } = layer.line.geometry.attributes

    const distances = (points: { getX(i: number): number }) =>
      Array.from({ length: layer.line.geometry.instanceCount }, (_, i) =>
        Number(points.getX(i).toFixed(2)),
      )

    expect(distances(instanceStart)).toEqual([0, 1.6, 3.2, 4.8, 6.4, 10, 11.6])
    expect(distances(instanceEnd)).toEqual([0.8, 2.4, 4, 5.6, 7, 10.8, 12])
  } finally {
    layer.line.geometry.dispose()
  }
})

it('往返校车的全线虚线各走右侧车道，路口旁两米的站点偏差不会画成掉头', async () => {
  const { shuttleRouteLayer } =
    await import('@/components/cqupt-campus/renderer/shuttle-route-layer')

  const layer = shuttleRouteLayer(() => 0)

  const legs: Coordinate[][] = [
    [
      [0, 0],
      [15, 0],
      [15, 2],
    ],
    [
      [15, 2],
      [15, 0],
      [30, 0],
    ],
  ]

  try {
    for (const reverse of [false, true]) {
      layer.show(
        reverse ? [...legs].reverse().map((p) => [...p].reverse()) : legs,
      )

      const { instanceStart, instanceEnd } = layer.line.geometry.attributes

      expect(instanceStart.count).toBe(Math.ceil(30 / 1.6))
      for (let i = 0; i < instanceStart.count; i++) {
        expect(instanceStart.getX(i)).toBeCloseTo(
          reverse ? 30 - i * 1.6 : i * 1.6,
          4,
        )
        expect(instanceStart.getZ(i)).toBeCloseTo(reverse ? -1.45 : 1.45)
        expect(instanceEnd.getZ(i)).toBeCloseTo(reverse ? -1.45 : 1.45)
      }
    }
  } finally {
    layer.line.geometry.dispose()
  }
})

it('四线双向经过宿舍和教学楼时，引导线给车身两侧留出净宽', async () => {
  const { shuttleRouteLayer } =
    await import('@/components/cqupt-campus/renderer/shuttle-route-layer')

  const { shuttleItinerary } =
    await import('@/components/cqupt-campus/sim/traffic/shuttle-lines')

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const layer = shuttleRouteLayer(campus.elevation, campus.buildings)

  try {
    for (const line of campus.shuttleLines)
      for (const order of [line, [...line].reverse()]) {
        layer.show(shuttleItinerary(order, campus.shuttleLinks))

        const { instanceStart, instanceEnd } = layer.line.geometry.attributes

        for (let i = 0; i < instanceStart.count; i++) {
          const x = instanceStart.getX(i),
            y = instanceStart.getZ(i)

          const dx = instanceEnd.getX(i) - x,
            dy = instanceEnd.getZ(i) - y

          const length = Math.hypot(dx, dy)

          if (length < 0.05) continue

          // The end caps and the centre of a dash lie on the driven line.
          // Sample the whole chassis, from rear to front, at its midpoint.
          const midpoint = length / 2

          const offsets = [
            0,
            length,
            ...[-5.7, -2.85, 0, 2.85, 5.7].map((d) => midpoint + d),
          ]

          for (const along of offsets) {
            const point = [x + (dx * along) / length, y + (dy * along) / length]
            const wall = campus.buildings.find((b) => occupies(point, b, 1.35))

            if (wall)
              throw Error(
                order[0].name + '出发的车身扫入' + (wall.name ?? wall.id),
              )
          }
        }
      }
  } finally {
    layer.line.geometry.dispose()
  }
})

it('终端短路和需要进站的长支路都保留去回两侧的线，站头不画横穿道路的虚线', async () => {
  const { shuttleRouteLayer } =
    await import('@/components/cqupt-campus/renderer/shuttle-route-layer')

  const layer = shuttleRouteLayer(() => 0)

  try {
    for (const distance of [7, 40]) {
      layer.show([
        [
          [0, 0],
          [distance, 0],
        ],
        [
          [distance, 0],
          [0, 0],
          [-10, 0],
        ],
      ])

      const start = layer.line.geometry.getAttribute('instanceStart')
      const end = layer.line.geometry.getAttribute('instanceEnd')

      let outbound = false,
        returning = false

      for (let i = 0; i < layer.line.geometry.instanceCount; i++) {
        expect(start.getZ(i)).toBeCloseTo(end.getZ(i), 4)
        if (start.getX(i) > distance - 2) {
          outbound ||= start.getZ(i) > 1.4
          returning ||= start.getZ(i) < -1.4
        }
      }

      expect(outbound && returning).toBe(true)
    }
  } finally {
    layer.line.geometry.dispose()
  }
})

it.each([
  ['三四教/逸夫楼', 2, 6],
  ['留学生楼', 1, 8],
  ['国际学院', 2, 36],
  ['后勤处路口', 3, 38],
])(
  '跟随经过%s的校车，双向实车中心都在全线图的同一条车道上',
  async (_, number, stationId) => {
    const { makeTraffic } =
      await import('@/components/cqupt-campus/sim/simulation')

    const { shuttleRouteLayer } =
      await import('@/components/cqupt-campus/renderer/shuttle-route-layer')

    const { shuttleItinerary } =
      await import('@/components/cqupt-campus/sim/traffic/shuttle-lines')

    const campus = makeCampus(
      data('campus'),
      readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
      data('atlas'),
    )

    const layer = shuttleRouteLayer(campus.elevation, campus.buildings)

    try {
      const bus = requiredFixture(
        makeTraffic(campus).find(
          (a) =>
            a.lineNumber === number &&
            a.stations!.some((s) => s.id === stationId),
        ),
      )

      const seen = new Set()

      for (
        let t = bus.entryClock;
        t! < bus.entryClock! + 420 && seen.size < 2;
        t!++
      ) {
        const { road, inbound } = bus.pose(t!)

        if (!road || seen.has(inbound)) continue

        seen.add(inbound)

        layer.show(
          shuttleItinerary(
            inbound ? [...bus.fullLine!].reverse() : bus.fullLine!,
            campus.shuttleLinks,
          ),
        )

        const { instanceStart, instanceEnd } = layer.line.geometry.attributes

        const dashes = Array.from({ length: instanceStart.count }, (_, i) => [
          [instanceStart.getX(i), instanceStart.getZ(i)],
          [instanceEnd.getX(i), instanceEnd.getZ(i)],
        ])

        let maxGap = 0

        const middle = road.stations!.find(
          (s) => s.station!.id === stationId,
        )!.along

        const [start, end] =
          stationId === 6
            ? [middle - 45, middle + 45]
            : [road.stations![0].along, road.stations!.at(-1)!.along]

        for (let d = start; d <= end; d += 0.37) {
          const p = road.at(d)
          let distance = Infinity

          for (const [a, b] of dashes)
            if (Math.abs(a[0] - p.x) < 5 && Math.abs(a[1] - p.y) < 5)
              distance = Math.min(distance, segmentDistance(p.x, p.y, a, b))

          maxGap = Math.max(maxGap, distance)
        }

        // In the middle of a 0.8 m gap, a vehicle is 0.4 m from the nearest dash.
        expect(maxGap, bus.id + (inbound ? ' 返程' : ' 去程')).toBeLessThan(
          0.55,
        )
      }

      expect(seen.size).toBe(2)
    } finally {
      layer.line.geometry.dispose()
    }
  },
)

it('站间道路在弯心重复一个坐标时，引导仍沿原来的弯道转向', async () => {
  const { shuttleRouteLayer } =
    await import('@/components/cqupt-campus/renderer/shuttle-route-layer')

  const layer = shuttleRouteLayer(() => 0)
  const turn: Coordinate = [12, 0]

  function vertices(points: Coordinate[]) {
    layer.show([points])

    const start = layer.line.geometry.getAttribute('instanceStart')

    return Array.from({ length: layer.line.geometry.instanceCount }, (_, i) => [
      start.getX(i),
      start.getZ(i),
    ])
  }

  try {
    expect(vertices([[0, 0], turn, turn, [12, 12]])).toEqual(
      vertices([[0, 0], turn, [12, 12]]),
    )
  } finally {
    layer.line.geometry.dispose()
  }
})
