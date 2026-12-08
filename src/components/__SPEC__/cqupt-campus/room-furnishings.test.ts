// @vitest-environment jsdom
import { buildingFixture } from './visit-fixture'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

function floors(name: string) {
  const { place } = visitFixture({ name })
  const b = makeBuilding(place, () => 0)

  openSection(b, true)

  return b.section!.floors
}

it('校医院首层集中挂号候诊，各楼层诊室的检查床与诊桌位于隔间内', () => {
  const [ground, ...upper] = floors('校医院')

  expect(ground.getObjectByName('reception')).toBeDefined()
  expect(ground.getObjectByName('waiting-bench')).toBeDefined()
  for (const floor of upper)
    expect(floor.getObjectByName('reception')).toBeUndefined()

  for (const floor of [ground, ...upper]) {
    expect(floor.getObjectByName('consultation-desks')).toBeDefined()
    expect(floor.getObjectByName('exam-couches')).toBeDefined()
    expect(floor.getObjectByName('partitions')).toBeDefined()
  }
})

it('住宅有独立起居角，宾馆保留双床、书桌和行李架', () => {
  const [home] = floors('住宅楼')
  const [hotel] = floors('重邮宾馆')

  expect(home.getObjectByName('living-room')).toBeDefined()
  expect(hotel.getObjectByName('luggage-rack')).toBeDefined()
  for (const floor of [home, hotel]) {
    expect(floor.getObjectByName('study-desks')).toBeDefined()
    expect(floor.getObjectByName('beds')).toBeDefined()
  }
})

it('报到通知注明的三栋学院楼在首层留出专用会议桌和座椅', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const campus = makeCampus(
    JSON.parse(
      readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
    ),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  )

  for (const name of [
    '自动化学院',
    '网络空间安全与信息法学院',
    '马克思主义学院',
  ]) {
    const place = requiredFixture(campus.buildings.find((p) => p.name === name))
    const b = makeBuilding(place, campus.elevation)

    openSection(b, true)

    const [ground, ...upper] = b.section!.floors

    const people = b.section!.visitors.filter((p) => p.floor === 1)

    expect(
      people.every((p) => b.section!.seats.includes(p.seat)),
      name,
    ).toBe(true)
    expect(ground.getObjectByName('meeting-table'), name).toBeDefined()
    expect(upper.every((f) => !f.getObjectByName('meeting-table'))).toBe(true)
  }
})

it.each(['clinic', 'hotel', 'class'])(
  '旋转楼翼中的 %s 保留座位、设备任务和床边动线',
  async (kind) => {
    const { roomInterior } =
      await import('@/components/cqupt-campus/world/buildings/room-interior')

    const angle = 0.47

    const rotate = ([x, y]: readonly [
      number,
      number,
      ...(number | undefined)[],
    ]): Coordinate => [
      31 + x * Math.cos(angle) - y * Math.sin(angle),
      -19 + x * Math.sin(angle) + y * Math.cos(angle),
    ]

    const outer: Coordinate[] = [
      [0, 0],
      [40.7, 0],
      [40.7, 23.4],
      [0, 23.4],
      [0, 0],
    ]

    const make = (ring: Coordinate[]) =>
      roomInterior(
        {
          place: buildingFixture({
            name: '测试楼翼',
            id: 'wing',
            rings: [ring],
          }),
          base: 12,
          roof: 22,
          levels: 3,
        },
        kind,
        null,
        undefined,
      )

    const straight = make(outer)
    const tilted = make(outer.map(rotate))

    const pointMatches = (
      a: readonly [number, number, ...(number | undefined)[]],
      b: readonly [number, number, ...(number | undefined)[]],
    ) => {
      const [x, y] = rotate(a)

      expect(b[0]).toBeCloseTo(x, 5)
      expect(b[1]).toBeCloseTo(y, 5)
    }

    expect(straight.seats.length).toBeGreaterThan(1)
    expect(tilted.seats).toHaveLength(straight.seats.length)
    expect(tilted.furniture).toBe(tilted.furniture)
    expect(tilted.furniture.children.map((node) => node.name)).toEqual(
      straight.furniture.children.map((node) => node.name),
    )
    for (const [i, a] of straight.seats.entries()) {
      const b = tilted.seats[i]

      pointMatches(a, b)
      expect(Math.sin(b[2] - a[2] - angle)).toBeCloseTo(0, 6)
      expect(b.slice(3)).toEqual(a.slice(3))

      const station = straight.stations.get(a)

      expect(tilted.stations.get(b)?.deskTask).toBe(station?.deskTask)
      if (station?.spine)
        pointMatches(station.spine, tilted.stations.get(b)!.spine!)
      if (station?.trip)
        for (const [j, point] of station.trip.stops.entries())
          pointMatches(point, tilted.stations.get(b)!.trip!.stops[j])

      const bed = straight.beds.get(a)

      if (bed) {
        pointMatches(bed.foot, tilted.beds.get(b)!.foot)
        for (const [j, p] of bed.approach.entries())
          pointMatches(p, tilted.beds.get(b)!.approach[j])
      }
    }

    if (kind === 'hotel') expect(tilted.beds.size).toBeGreaterThan(0)
    if (kind === 'clinic')
      expect(
        [...tilted.stations.values()].some(
          (s) => s.trip?.task === 'checkingSupplies',
        ),
      ).toBe(true)
    if (kind === 'class') expect(tilted.seats.some((s) => s[3] > 0)).toBe(true)
  },
)
