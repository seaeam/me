// @vitest-environment jsdom
import { buildingFixture } from './visit-fixture'
import { meshFixture } from './mesh-fixture'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { litWindows } from '@/components/cqupt-campus/world/campus-lighting'
import { venueActivity } from '@/components/cqupt-campus/data/venues'
import { visitFixture } from './visit-fixture'

configure({ colors: {}, locale: 'zh', present() {} })

it('本科公寓在周五、周六晚延后熄灯，周日恢复平日节奏', () => {
  const { place } = visitFixture({ name: '兴业苑2舍', use: 'dormitory' })

  // The model starts on Friday. Fix the night seed to isolate the weekly clock.
  const panes = (day: number, hour: number) =>
    litWindows(place, day * 24 + hour, 0, 120)

  const night = panes(0, 2)

  for (const day of [0, 1, 7]) {
    expect(panes(day, 23.5)).toBeGreaterThan(night)
    expect(panes(day, 23 + 55 / 60)).toBeGreaterThan(night)
    expect(panes(day, 24)).toBe(night)
    expect(venueActivity(place, 0, day * 24 + 23.5, 2).action).toBe('dorm')
  }

  for (const day of [2, 3, 6]) {
    expect(panes(day, 23 + 25 / 60)).toBeGreaterThan(night)
    expect(panes(day, 23.5)).toBe(night)
    expect(venueActivity(place, 0, day * 24 + 23.5, 2).action).toBe('sleeping')
  }
})

it('跨过周六零点，在桌前起身的住校生连续走向自己的床，不会瞬移或提前起床', async () => {
  const { Group } = await import('three')

  const { positionOccupant, bedsideRoute } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const place = buildingFixture({
    kind: 'building',
    name: '兴业苑2舍',
    use: 'dormitory',
  })

  const seat: Parameters<typeof bedsideRoute>[0] = [0, 0, 0, 0]

  const bed: Parameters<typeof bedsideRoute>[1] = {
    foot: [3, 2, 1.67],
    h: Math.PI / 2,
    approach: [
      [0, 2],
      [2, 2],
    ],
  }

  // This room switches off at 23:25 on teaching nights and 23:55 on Friday.
  const guest = {
    seat,
    bed,
    layer: new Group(),
    floor: 1,
    group: new Group(),
    animate() {},
    routine: bedsideRoute(seat, bed, { bedtime: 23 + 25 / 60, rise: 7 }),
  }

  const at = (civil: number) =>
    positionOccupant(guest, { place, base: 0, roof: 3, levels: 1 }, 0, civil)

  expect(at(23.75).activity).toBe('dorm')
  expect(at(24 - 1 / 3600).activity).toBe('bedtime')

  const before = guest.group.position.clone()

  expect(at(24 + 1 / 3600).activity).toBe('bedtime')
  expect(before.distanceTo(guest.group.position)).toBeLessThan(0.012)
  expect(at(25).activity).toBe('sleeping')
  expect(at(24 + 6.75).activity).toBe('waking')
  expect(at(31).activity).toBe('dorm')
  expect(at(48 + 23.75).activity).toBe('bedtime')
})

it('夜深留下的小灯比同扇窗晚自习时暗，午夜前后保持同一批窗和亮度', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { FILL } =
    await import('@/pages/post/components/factory-yard/vendor/yard/theme')

  const { place } = visitFixture({ name: '宁静苑9舍', use: 'dormitory' })
  const b = makeBuilding(place, () => 0)
  const update = facadeLights(b)
  const { mesh } = b.residence!
  const { geometry } = mesh

  function illumination(civil: number) {
    update(civil, 0)

    const result = new Map<number, number>()

    for (const group of geometry.groups) {
      const material = Array.isArray(mesh.material)
        ? mesh.material[group.materialIndex!]
        : mesh.material

      if (material === FILL.glass) continue

      for (let j = group.start; j < group.start + group.count; j += 6) {
        const vertex = geometry.index!.getX(j)

        const brightness = material.vertexColors
          ? geometry.attributes.color.getX(vertex)
          : 1

        result.set(vertex / 6, brightness)
      }
    }

    return result
  }

  const study = illumination(21)
  const late = illumination(24)

  expect(late.size).toBeGreaterThan(0)
  expect(late.size).toBeLessThanOrEqual(3)
  for (const [pane, brightness] of late) {
    expect(brightness).toBeGreaterThan(0)
    expect(brightness).toBeLessThan(study.get(pane)! * 0.3)
  }

  expect(illumination(26)).toEqual(late)
  expect(illumination(24 + 7.25)).toEqual(study)
})

it('三盏夜间小灯能分布在不同立面，同一晚的窗不会重新抽取', async () => {
  const { makeBuilding } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { place } = visitFixture({
    name: '明理苑5舍',
    use: 'dormitory',
    levels: 6,
    height: 19.8,
  })

  const b = makeBuilding(place, () => 0)
  const update = facadeLights(b)
  const { mesh, panes } = b.residence!
  let dispersed = 0

  for (let night = 0; night < 30; night++) {
    update(night * 24 + 25, night)

    const { index, groups } = mesh.geometry

    if (groups[0].count !== 18) continue

    const lit = Array.from(
      { length: 3 },
      (_, i) => index!.getX(groups[0].start + i * 6) / 6,
    )

    const faces = new Set(
      lit.map((i) => {
        const { x, y } = panes[i]

        if (x < 44) return 'west'
        if (x > 68) return 'east'

        return y < 2 ? 'north' : 'south'
      }),
    )

    if (faces.size === 3) dispersed++
  }

  expect(dispersed).toBeGreaterThan(0)
})

it.each([
  ['明理苑5舍', 'loft-desks'],
  ['知行苑5舍', 'shared-study-table'],
  ['明志苑1舍', 'study-desks'],
])(
  '%s 熄灯后的外墙亮窗对应同层桌面小灯，重新打开剖面仍是同一间',
  async (name, deskType) => {
    const { makeBuilding, openSection } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const { facadeLights } =
      await import('@/components/cqupt-campus/world/campus-lighting')

    const { FILL } =
      await import('@/pages/post/components/factory-yard/vendor/yard/theme')

    const { Raycaster, Vector3 } = await import('three')

    const { place } = visitFixture({
      name,
      use: 'dormitory',
      levels: 6,
      height: 19.8,
    })

    const b = makeBuilding(place, () => 0)
    const facade = facadeLights(b)

    function litPanes() {
      const { groups, index } = b.residence!.mesh.geometry
      const lit = groups[0]

      return Array.from(
        { length: lit.count / 6 },
        (_, i) => b.residence!.panes[index!.getX(lit.start + i * 6) / 6],
      )
    }

    facade(24, 0)

    const beforeOpening = litPanes()

    openSection(b, true)
    b.group.updateMatrixWorld(true)

    const fixtures = b.section!.floors.flatMap((floor) =>
      floor.getObjectsByProperty('name', 'bedroom-lamps').map((room) => ({
        room,
        floor,
        main: room.getObjectByName('ceiling-diffuser'),
        desk: room.getObjectByName('desk-diffuser'),
        pool: room.getObjectByName('lamp-light'),
      })),
    )

    expect(fixtures.length).toBeGreaterThan(1)

    function at(civil: number, night: number, dusk = 1) {
      facade(civil, night)
      b.section!.lightBedrooms!(dusk)

      return fixtures.filter(({ pool }) => pool!.visible)
    }

    expect(at(21, 0)).toHaveLength(0)
    expect(
      fixtures.every(
        ({ main, desk }) =>
          meshFixture(main!).material === FILL.lamp &&
          meshFixture(desk!).material === FILL.glass,
      ),
    ).toBe(true)

    let litNights = 0
    const ray = new Raycaster()

    for (let night = 0; night < 16; night++) {
      const late = at(24 + night * 24, night)

      expect(
        fixtures.every(
          ({ main }) => meshFixture(main!).material === FILL.glass,
        ),
      ).toBe(true)

      const panes = litPanes()

      if (night === 0) expect(panes).toEqual(beforeOpening)

      expect(late).toHaveLength(panes.length)

      const remaining = new Set(panes)

      if (late.length) litNights++

      for (const { main, desk, floor, pool } of late) {
        expect(meshFixture(desk!).material).toBe(FILL.lamp)

        const onFloor = [...remaining].filter(
          (p) => p.floor === b.section!.floors.indexOf(floor) + 1,
        )

        const distance = (p: { x: number; y: number }) =>
          Math.hypot(p.x - main!.position.x, p.y - main!.position.z)

        const closest = onFloor.sort((a, b) => distance(a) - distance(b))[0]

        expect(closest).toBeDefined()
        expect(distance(closest)).toBeLessThan(7)
        remaining.delete(closest)

        const p = new Vector3().fromBufferAttribute(
          meshFixture(pool!.children[0]).geometry.attributes.position,
          0,
        )

        pool!.children[0].localToWorld(p)
        ray.set(p, new Vector3(0, -1, 0))

        const tables = floor
          .getObjectByName(deskType)!
          .children.filter(
            (o) =>
              'isMesh' in o &&
              o.isMesh &&
              !('isLineSegments2' in o && o.isLineSegments2),
          )

        const hit = ray.intersectObjects(tables)[0]

        expect(hit?.distance).toBeGreaterThan(0)
        expect(hit.distance).toBeLessThan(0.012)
      }

      openSection(b, false)
      openSection(b, true)
      expect(at(26 + night * 24, night)).toEqual(late)
    }

    expect(litNights).toBeGreaterThan(0)
    expect(at(10, 0, 0)).toHaveLength(0)
    expect(
      fixtures.every(({ main }) => meshFixture(main!).material === FILL.glass),
    ).toBe(true)
  },
)

it('同一周几的不同夜晚有独立熄灯和起床时间，外窗和住户共享当天作息', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { facadeLights } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { positionOccupant } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const b = makeBuilding(
    buildingFixture({
      name: '明理苑5舍',
      use: 'dormitory',
      worldSeed: 'ridge',
    }),
    () => 0,
  )

  openSection(b, true)

  const update = facadeLights(b)
  const resident = b.section!.visitors.find((p) => p.bed && p.floor === 1)!
  const pane = b.residence!.atDesk([resident.seat[0], resident.seat[1]], 1)!

  const nights = new Set<number>(),
    mornings = new Set<number>()

  for (let n = 0; n < 6; n++) {
    const day = 7 * n + 3

    const at = (minute: number) => {
      const civil = day * 24 + minute / 60

      update(civil, day)

      const state = positionOccupant(resident, b, 0, civil)

      expect(state.activity === 'dorm').toBe(pane.brightness === 1)

      return pane.brightness === 1
    }

    nights.add(
      Array.from({ length: 110 }, (_, i) => i + 22 * 60).find((t) => !at(t))!,
    )
    mornings.add(
      Array.from({ length: 120 }, (_, i) => i + 30 * 60).find((t) => at(t))!,
    )
  }

  expect(nights.size).toBeGreaterThan(2)
  expect(mornings.size).toBeGreaterThan(2)
})
