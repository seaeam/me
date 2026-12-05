// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '../model'
import { occupies } from '../clearance'
import { configure } from '../../post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const data = (name) =>
  JSON.parse(readFileSync('public/media/cqupt-campus/' + name + '.geojson'))

it('四条全线图的每对相邻站都沿地图机动车道相接，返程逐段反向', async () => {
  const { shuttleItinerary } = await import('../shuttle-lines')

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const roads = campus.roads.filter((r) =>
    ['residential', 'service', 'unclassified'].includes(r.use),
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
      ])
        expect(
          Math.hypot(stop.center[0] - p[0], stop.center[1] - p[1]),
        ).toBeLessThan(20)

      for (let j = 1; j < path.length; j++) {
        const a = path[j - 1],
          b = path[j]

        const length = Math.hypot(b[0] - a[0], b[1] - a[1])
        const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])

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
  const { shuttleItinerary } = await import('../shuttle-lines')
  const { shuttleRouteLayer } = await import('../shuttle-route-layer')
  const stations = [1, 2, 3, 4].map((id) => ({ id }))

  const links = [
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
  const { shuttleRouteLayer } = await import('../shuttle-route-layer')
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

    const distances = (points) =>
      Array.from({ length: points.count }, (_, i) =>
        Number(points.getX(i).toFixed(2)),
      )

    expect(distances(instanceStart)).toEqual([0, 1.6, 3.2, 4.8, 6.4, 10, 11.6])
    expect(distances(instanceEnd)).toEqual([0.8, 2.4, 4, 5.6, 7, 10.8, 12])
  } finally {
    layer.line.geometry.dispose()
  }
})
