// @vitest-environment jsdom
import { loadCampusModel } from './read-campus-geometry'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { ShuttleLink } from '@/components/cqupt-campus/kernel/model-types'
import { expect, it } from 'vitest'
import { occupies } from '@/components/cqupt-campus/kernel/clearance'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

it('四条全线图的每对相邻站都沿地图机动车道相接，返程逐段反向', async () => {
  const { shuttleItinerary } =
    await import('@/components/cqupt-campus/sim/traffic/shuttle-lines')

  const campus = loadCampusModel()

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
