import type { CampusRoad } from '@/components/cqupt-campus/kernel/model-types'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { campusFixture } from './model-fixture'
import { afterEach, expect, it, vi } from 'vitest'
import { makeGrounds } from '@/components/cqupt-campus/world/grounds'

afterEach(() => vi.unstubAllGlobals())

const motor = (points: Coordinate[]) => ({
  kind: 'road' as const,
  id: 'road',
  use: 'residential',
  points,
})

const walk = (points: Coordinate[]) => ({
  kind: 'road' as const,
  id: 'road',
  use: 'footway',
  points,
})

function drawRoads(
  roads: CampusRoad[],
  elevation: (x: number, y: number) => number = () => 0,
  project: Parameters<typeof makeGrounds>[2]['project'] = ([x, y]) => [x, y],
) {
  class PaperPath {
    rings: Coordinate[][] = []
    moveTo(x: number, y: number) {
      this.rings.push([[x, y]])
    }
    lineTo(x: number, y: number) {
      this.rings.at(-1)!.push([x, y])
    }
    closePath() {}
  }

  vi.stubGlobal('Path2D', PaperPath)

  const map = campusFixture({
    roads,
    fields: [],
    samples: [[0]],
    elevation,
    boundary: [
      [-40, -40],
      [100, -40],
      [100, 100],
      [-40, 100],
      [-40, -40],
    ],
    terrainCells: () => [],
  })

  const lines: Coordinate[][] = []
  const stripes: Coordinate[][] = []
  const paving: Coordinate[][] = []

  makeGrounds(map, [], { project }).draw(
    {
      save() {},
      restore() {},
      clip() {},
      stroke(shape?: Path2D) {
        if (!(shape instanceof PaperPath)) return
        if (this.strokeStyle === 'asphalt') paving.push(...shape.rings)
        if (this.strokeStyle === 'lane' && shape.rings.length > 1)
          lines.push(...shape.rings)
      },
      fill(shape?: Path2D | CanvasFillRule) {
        if (!(shape instanceof PaperPath)) return
        if (this.fillStyle === 'zebra') stripes.push(...shape.rings)
      },
    } as CanvasRenderingContext2D,
    4,
    { line: 'lane', ink: 'zebra', road: 'asphalt' },
  )

  return { lines, stripes, paving }
}

it('两侧实线和三米长的中心虚线沿机动车道延伸，在步道上不画车道线', () => {
  const { lines } = drawRoads([
    motor([
      [0, 0],
      [19, 0],
      [40, 0],
    ]),
    walk([
      [0, 18],
      [40, 18],
    ]),
  ])

  const centre = lines.filter((line) =>
    line.every(([, y]) => Math.abs(y) < 0.01),
  )

  const edges = lines.filter((line) => Math.abs(line[0][1]) > 1)

  expect(centre.length).toBeGreaterThan(4)
  for (const dash of centre) expect(dash.at(-1)![0] - dash[0][0]).toBeCloseTo(3)

  expect(edges).toHaveLength(2)
  for (const line of edges) {
    expect(line.at(-1)![0] - line[0][0]).toBeGreaterThan(36)
    expect(Math.abs(line[0][1])).toBeLessThan(2.5)
  }
})

it('步道接入车道中心并向对侧路缘延伸时，在真实过街路径上画一组斑马线', () => {
  const { stripes, lines } = drawRoads([
    motor([
      [0, 0],
      [20, 0],
      [60, 0],
    ]),
    walk([
      [20, -14],
      [20, 0],
    ]),
    walk([
      [20, 0],
      [20, 14],
    ]),
    walk([
      [40, -8],
      [55, -8],
    ]),
  ])

  expect(stripes).toHaveLength(4)
  for (const corners of stripes) {
    expect(corners).toHaveLength(4)
    expect(Math.min(...corners.map(([x]) => x))).toBeCloseTo(18.6)
    expect(Math.max(...corners.map(([x]) => x))).toBeCloseTo(21.4)
    expect(corners.every(([, y]) => Math.abs(y) < 2.5)).toBe(true)
  }

  expect(lines.some((line) => line[0][0] < 22 && line.at(-1)![0] > 18)).toBe(
    false,
  )
})

it('在三岔路口三条进口道前收住标线，普通弯折与道路数据分段仍可画线', () => {
  const { lines, stripes } = drawRoads([
    motor([
      [0, 0],
      [30, 0],
      [65, 0],
    ]),
    motor([
      [30, 0],
      [30, 28],
      [35, 34],
    ]),
    walk([
      [30, -12],
      [30, 0],
    ]),
  ])

  expect(
    lines.some((line) =>
      line.some(([x, y]) => Math.abs(x - 30) < 3 && Math.abs(y) < 3),
    ),
  ).toBe(false)
  expect(stripes).toHaveLength(0)
  expect(lines.some((line) => line.some(([x, y]) => x > 33 && y > 30))).toBe(
    true,
  )
})

it('穿过整条机动车道的斜向步道沿行进方向排布条纹，折回同侧的步道留白', () => {
  const { stripes } = drawRoads([
    motor([
      [0, 0],
      [65, 0],
    ]),
    walk([
      [12, -12],
      [24, 12],
    ]),
    walk([
      [40, -9],
      [42, 0],
      [44, -9],
    ]),
  ])

  expect(stripes).toHaveLength(4)
  for (const corners of stripes) {
    const [x, y] = [0, 1].map(
      (i) => corners.reduce((sum, p) => sum + p[i], 0) / corners.length,
    )

    expect(x).toBeCloseTo(18 + y / 2)
  }
})

it('斜穿车道的斑马线需要为两侧条纹预留距离，靠近支路口时留出整个路口', () => {
  const { stripes } = drawRoads([
    motor([
      [0, 0],
      [30, 0],
      [60, 0],
    ]),
    motor([
      [30, 0],
      [30, 20],
    ]),
    walk([
      [16, -9],
      [31, 9],
    ]),
  ])

  expect(stripes).toHaveLength(0)
})

it('坡顶位于测绘顶点之间时，标线和车道路面共同经过坡顶', () => {
  const elevation = (x: number) => Math.max(0, 1 - Math.abs(x - 6) / 6)

  const { lines, paving } = drawRoads(
    [
      motor([
        [0, 0],
        [12, 0],
      ]),
    ],
    elevation,
    ([x, y], h: number) => [x, y - h],
  )

  expect(paving[0]).toContainEqual([6, -1])
  for (const edge of lines.filter((line) => Math.abs(line[0][1]) > 1))
    expect(edge).toContainEqual([6, edge[0][1] - 1])
})
