import { readCampusGeometry } from './read-campus-geometry'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import {
  markStadium,
  stadiumLayout,
} from '@/components/cqupt-campus/world/sports/athletics'
import { contains } from '@/components/cqupt-campus/kernel/footprint'

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
)

it.each([
  ['风华运动场', 2, 1, 0],
  ['太极运动场', 2, 2, 3],
])(
  '%s 的田赛点位逐项落在本场，沙坑、起跳板与投掷圈避开足球场和跑道',
  (name, shots, longs, triples) => {
    const field = campus.fields.find((f) => f.name === name)!
    const events = field.events ?? []

    for (const [type, count] of [
      ['shot_put', shots],
      ['long_jump', longs],
      ['triple_jump', triples],
    ] as const)
      expect(events.filter((event) => event.type === type)).toHaveLength(count)

    for (const event of events) {
      expect(contains(event.point, field.rings[0])).toBe(true)
      expect(event.node).toMatch(/^node\/\d+$/)
    }

    const { lane, point, halfLength, halfWidth } = stadiumLayout(field)

    const pitch = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([u, v]) => point(u * halfLength, v * halfWidth))

    const oval = (i: number) => {
      const path = lane(i)

      return Array.from({ length: 720 }, (_, j) => {
        const { x, y } = path.at((j * path.length) / 720)

        return [x, y]
      })
    }

    const inner = oval(0),
      outer = oval(8)

    let baseCommands = 0

    markStadium({ ...field, events: [] }, () => baseCommands++)

    const commands: {
      points: [number, number][]
      color: string
      stroke: boolean
    }[] = []

    markStadium(field, (points, color, stroke) =>
      commands.push({ points, color, stroke }),
    )

    const markings = commands.slice(baseCommands)
    const fills = markings.filter((s) => !s.stroke)

    const span = (a: number[], b: number[]) =>
      Math.hypot(a[0] - b[0], a[1] - b[1])

    for (const { color, points } of fills) {
      if (color === 'detail')
        expect(span(points[0], points[16])).toBeCloseTo(2.135, 5)
      if (color === 'sand')
        expect(span(points[1], points[2])).toBeCloseTo(2.9, 5)
      if (color === 'ink') {
        expect(span(points[0], points[1])).toBeCloseTo(0.2, 5)
        expect(span(points[1], points[2])).toBeCloseTo(1.22, 5)
      }
    }

    expect(fills.filter((s) => s.color === 'sand')).toHaveLength(
      longs + triples,
    )
    expect(fills.filter((s) => s.color === 'detail')).toHaveLength(shots)
    expect(fills.filter((s) => s.color === 'ink')).toHaveLength(longs + triples)

    for (const { points } of markings) {
      for (let j = 0; j < points.length; j++) {
        const a = points[j],
          b = points[(j + 1) % points.length]

        const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]))

        for (let k = 0; k <= n; k++) {
          const p = a.map((v, i) => v + ((b[i] - v) * k) / (n || 1))

          expect(contains(p, field.rings[0])).toBe(true)
          expect(contains(p, pitch)).toBe(false)
          expect(contains(p, outer) && !contains(p, inner)).toBe(false)
        }
      }
    }
  },
)
