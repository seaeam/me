// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: 50 * s.length }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const people = makeTraffic(campus)

it.each([
  [
    '数字图书馆',
    ['device-lending', 'overhead-scanner', 'media-review', 'quiet-monitors'],
  ],
  [
    '老图书馆',
    ['hold-shelves', 'parallel-stacks', 'map-drawers', 'reference-carrels'],
  ],
  ['学术报告厅', ['lecture-stage', 'seminar-tables', 'av-control']],
])(
  '%s 的各层都有独立用途，设施在对应的可打开楼层中',
  async (name, features) => {
    const { makeBuilding, openSection } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const place = campus.buildings.find((p) => p.name === name)!

    const b = makeBuilding(
      place,
      campus.elevation,
      people.find((a) => a.visit?.place === place)?.visit,
    )

    openSection(b, true)
    assert(b.section)
    expect(b.section.floors).toHaveLength(features.length)
    for (const [i, feature] of features.entries()) {
      const layers = b.section.floors.filter((layer) =>
        layer.getObjectByName(feature),
      )

      expect(
        layers.map((l) => l.name),
        feature,
      ).toEqual([b.section.floors[i].name])
    }

    if (name === '学术报告厅') {
      // Reserve enough uninterrupted floor area for a full audience and a rear aisle.
      expect(b.section.seats.length).toBeGreaterThanOrEqual(72)
      expect(
        b.section.floors[1].getObjectByName('discussion-table'),
      ).toBeDefined()
      expect(b.section.floors[0].getObjectByName('lecture-seats')).toBeDefined()
      expect(
        b.section.floors[0].getObjectByName('tiered-seating'),
      ).toBeUndefined()
      expect(b.section.visitors.some((p) => p.floor === 1 && p.seat)).toBe(true)
    }
  },
)

it('大型馆层按业务分配空间，藏书层和数字加工层各自有成片的工作区域', async () => {
  const { libraryFloor } =
    await import('@/components/cqupt-campus/world/interiors/library-bays')

  function count(level: number, digital: boolean, names: string[]) {
    const zones: string[] = []

    libraryFloor(
      { minX: 0, maxX: 58, minY: 0, maxY: 43 },
      5.4,
      4.8,
      () => true,
      [0, 0],
      (kind) => ({ kind, seats: [], parts: [], berths: [] }),
      (layout) => zones.push(layout.kind!),
      (x, y) => [x, y],
      0,
      digital,
      level,
    )

    return zones.filter((z) => names.includes(z)).length / zones.length
  }

  expect(
    count(2, false, ['stacks', 'library-parallel-stacks']),
  ).toBeGreaterThan(0.4)
  expect(
    count(2, true, ['e-resources', 'library-overhead-scanner']),
  ).toBeGreaterThan(0.42)
  expect(
    count(4, false, ['carrels', 'library-reference-carrels']),
  ).toBeGreaterThan(0.5)
})
