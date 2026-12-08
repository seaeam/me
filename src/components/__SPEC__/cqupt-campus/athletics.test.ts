import assert from 'node:assert/strict'
import { Path } from '@/pages/post/components/factory-yard/vendor/yard/kernel/path'
import type { GroundContext } from '@/components/cqupt-campus/renderer/drawing-canvas'
import type {
  CampusModel,
  CampusField,
} from '@/components/cqupt-campus/kernel/model-types'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { expect, it } from 'vitest'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

const frame: Coordinate[] = [
  [0, 0],
  [140, 0],
  [140, 184],
  [0, 184],
]

const venue: CampusField = {
  id: 'stadium',
  kind: 'sport',
  box: { minX: 0, minY: 0, maxX: 140, maxY: 184 },
  center: [70, 92],
  rings: [[...frame, frame[0]]],
  use: 'soccer;running',
  name: '太极运动场',
  frame,
}

it('外道跑者走完一圈的弯道比相邻内道长，直道和弯道均可独立超越', () => {
  const runners = makeTraffic({
    fields: [venue],
    boundary: [],
    roads: [],
    buildings: [],
  }).filter((a) => a.kind === 'runner')

  expect(runners).toHaveLength(7)
  for (const [i, outer] of runners.slice(1).entries()) {
    const inner = runners[i].path
    const lane = outer.path

    assert(inner instanceof Path && lane)

    expect(lane.length - inner.length).toBeCloseTo(2 * Math.PI * 1.22, 4)
    for (let s = 0; s < lane.length; s += 7) {
      const p = lane.at(s)
      const q = inner.at(inner.nearest(p.x, p.y))

      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeCloseTo(1.22, 4)
    }
  }
})

it('画在地面的分道线夹住跑者的真实路线，直道和弯道两边各留半道', async () => {
  const { makeGrounds } =
    await import('@/components/cqupt-campus/world/grounds')

  const { vi } = await import('vitest')
  const ring = [...frame, frame[0]]
  const field = { ...venue, rings: [ring] }

  const map: CampusModel = {
    buildings: [],
    plazas: [],
    monuments: [],
    shuttleLines: [],
    shuttleLinks: [],
    shuttleSections: [],
    studentSample: 0,
    fields: [field],
    roads: [],
    boundary: ring,
    elevation: () => 0,
    samples: [[0]],
    terrainCells: () => [],
  }

  const chalk: Coordinate[][] = []

  class PaperPath {
    points: Coordinate[] = []
    moveTo(x: number, y: number) {
      this.points.push([x, y])
    }
    lineTo(x: number, y: number) {
      this.points.push([x, y])
    }
    closePath() {}
  }

  vi.stubGlobal('Path2D', PaperPath)
  try {
    const ctx = {
      strokeStyle: '',
      lineWidth: 1,
      save() {},
      restore() {},
      clip() {},
      fill() {},
      stroke(path?: Path2D) {
        if (this.strokeStyle === 'chalk' && path instanceof PaperPath)
          chalk.push(path.points)
      },
    }

    const grounds = makeGrounds(map, [], { project: ([x, y]) => [x, y] })

    const screenWidths = (zoom: number) => {
      const widths: number[] = []

      grounds.draw(
        {
          ...ctx,
          stroke() {
            if (this.strokeStyle === 'chalk') widths.push(this.lineWidth * zoom)
          },
        } as GroundContext,
        zoom,
        { line: 'chalk' },
      )

      return widths
    }

    expect(screenWidths(0.25)).toEqual(screenWidths(4))
    grounds.draw(ctx as GroundContext, 10, { line: 'chalk' })

    const runners = makeTraffic({ ...map, buildings: [] }).filter(
      (a) => a.kind === 'runner',
    )

    for (const runner of runners) {
      for (const time of [0, 19, 58, 99]) {
        const p = runner.pose(time)

        const distances = chalk
          .map((points) => {
            let closest = Infinity

            for (let i = 1; i < points.length; i++) {
              const [x, y] = points[i - 1]

              const dx = points[i][0] - x,
                dy = points[i][1] - y

              const t = Math.max(
                0,
                Math.min(
                  1,
                  ((p.x - x) * dx + (p.y - y) * dy) / (dx * dx + dy * dy || 1),
                ),
              )

              closest = Math.min(
                closest,
                Math.hypot(p.x - x - t * dx, p.y - y - t * dy),
              )
            }

            return closest
          })
          .sort((a, b) => a - b)

        expect(distances[0]).toBeCloseTo(0.61, 1)
        expect(distances[1]).toBeCloseTo(0.61, 1)
      }
    }
  } finally {
    vi.unstubAllGlobals()
  }
})
