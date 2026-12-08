// @vitest-environment jsdom
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { labels, placeName } from '@/components/cqupt-campus/data/landmarks'

configure({ colors: {}, locale: 'zh', present() {} })

const source = (name: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

const campus = makeCampus(
  source('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  source('atlas'),
)

const field = requiredFixture(
  campus.fields.find((p) => p.name === '中心网球场'),
)

it('数字图书馆北侧的四片网球场在同一平台，场线与楼房没有重叠', () => {
  expect(field).toBeDefined()
  expect(labels).toContain(field.name)
  expect(placeName(field, 'en')).toBe('Central Tennis Courts')
  expect(field.center[1]).toBeLessThan(
    campus.buildings.find((b) => b.name === '数字图书馆')!.center[1],
  )

  const centers = field.tennisCenters

  expect(centers).toHaveLength(4)

  const gaps = centers!.slice(1).map(([x], i) => x - centers![i][0])

  expect(gaps[1]).toBeGreaterThan(Math.max(gaps[0], gaps[2]))

  const level = campus.elevation(...field.center)

  for (const [x, y] of centers!)
    for (const dx of [-5.485, 0, 5.485])
      for (const dy of [-11.885, 0, 11.885]) {
        const sample: Coordinate = [x + dx, y + dy]

        expect(contains(sample, field.rings[0])).toBe(true)
        expect(campus.elevation(...sample)).toBeCloseTo(level, 2)
        expect(campus.buildings.some((b) => contains(sample, b.rings[0]))).toBe(
          false,
        )
      }
})

it('地图上另一块较小的网球用地使用球场名称，未标注标准场数', () => {
  const other = requiredFixture(
    campus.fields.find((p) => p.id === 'way/1501045064'),
  )

  expect(placeName(other, 'zh')).toContain('网球场')
  expect(placeName(other, 'en')).toContain('tennis court')
  expect(other.tennisCenters).toBeUndefined()
})

it('每片场地有双打边线、单打边线与四个发球区，球网在中央下垂', async () => {
  const { outdoorTennis } =
    await import('@/components/cqupt-campus/world/sports/tennis-court')

  const group = outdoorTennis(field, campus.elevation)

  function segments(name: string) {
    const { instanceStart: a, instanceEnd: b } = meshFixture(
      group.getObjectByName(name)!.children[0],
    ).geometry.attributes

    const point = (
      s: {
        getX(i: number): number
        getY(i: number): number
        getZ(i: number): number
      },
      i: number,
    ) => [s.getX(i), s.getY(i), s.getZ(i)]

    return Array.from({ length: a.count }, (_, i) => [point(a, i), point(b, i)])
  }

  const paint = segments('tennis-markings')

  const length = ([a, b]: number[][]) =>
    Math.hypot(...a.map((v, i: number) => v - b[i]))

  for (const [span, number] of [
    [23.77, 16],
    [10.97, 8],
    [8.23, 8],
    [12.8, 4],
    [0.1, 8],
  ] as const) {
    expect(
      paint.filter((s) => Math.abs(length(s) - span) < 0.002),
    ).toHaveLength(number)
  }

  const tape = segments('tennis-tapes')

  for (const [x, y] of field.tennisCenters!) {
    const level = campus.elevation(x, y)

    const vertices = tape
      .flat()
      .filter(([a, , b]) => Math.hypot(a - x, b - y) < 6.405)

    const distances = vertices.map(([a, , b]) => Math.hypot(a - x, b - y))

    expect(Math.max(...distances)).toBeCloseTo(10.97 / 2 + 0.914, 2)
    expect(
      vertices.find((_, i) => distances[i] < 0.002)![1] - level,
    ).toBeCloseTo(0.914, 3)
    for (const [, h] of vertices.filter((_, i) => distances[i] > 6.39))
      expect(h - level).toBeCloseTo(1.07, 3)
  }

  expect(group.getObjectByName('tennis-posts')).toBeDefined()
  expect(group.getObjectByName('tennis-mesh')).toBeDefined()
})
