import { expect, it } from 'vitest'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

const frame = [
  [0, 0],
  [140, 0],
  [140, 184],
  [0, 184],
]

const venue = { use: 'soccer;running', name: '太极运动场', frame }

it('外道跑者走完一圈的弯道比相邻内道长，直道和弯道均可独立超越', () => {
  const runners = makeTraffic({
    fields: [venue],
    roads: [],
    buildings: [],
  }).filter((a) => a.kind === 'runner')

  expect(runners).toHaveLength(7)
  for (const [i, outer] of runners.slice(1).entries()) {
    const inner = runners[i].path
    const lane = outer.path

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

  const map = {
    fields: [field],
    roads: [],
    boundary: ring,
    elevation: () => 0,
    samples: [[0]],
    terrainCells: () => [],
  }

  const chalk = []

  class PaperPath {
    points = []
    moveTo(x, y) {
      this.points.push([x, y])
    }
    lineTo(x, y) {
      this.points.push([x, y])
    }
    closePath() {}
  }

  vi.stubGlobal('Path2D', PaperPath)
  try {
    const ctx = {
      save() {},
      restore() {},
      clip() {},
      fill() {},
      stroke(path) {
        if (this.strokeStyle === 'chalk') chalk.push(path.points)
      },
    }

    const grounds = makeGrounds(map, [], { project: (p) => p })

    const screenWidths = (zoom) => {
      const widths = []

      grounds.draw(
        {
          ...ctx,
          stroke() {
            if (this.strokeStyle === 'chalk') widths.push(this.lineWidth * zoom)
          },
        },
        zoom,
        { line: 'chalk' },
      )

      return widths
    }

    expect(screenWidths(0.25)).toEqual(screenWidths(4))
    grounds.draw(ctx, 10, { line: 'chalk' })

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
