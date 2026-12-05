// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { litWindows } from '../campus-lighting'
import { venueActivity } from '../venues'
import { visitFixture } from './visit-fixture'

configure({ colors: {}, locale: 'zh', present() {} })

it('本科公寓在周五、周六晚延后熄灯，周日恢复平日节奏', () => {
  const { place } = visitFixture({ name: '兴业苑2舍', use: 'dormitory' })
  // The model starts on Friday. Fix the night seed to isolate the weekly clock.
  const panes = (day, hour) => litWindows(place, day * 24 + hour, 0, 120)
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
  const { positionOccupant, bedsideRoute } = await import('../indoor-occupants')
  const place = { kind: 'building', name: '兴业苑2舍', use: 'dormitory' }
  const seat = [0, 0, 0, 0]

  const bed = {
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
    floor: 1,
    group: new Group(),
    animate() {},
    routine: bedsideRoute(seat, bed, { bedtime: 23 + 25 / 60, rise: 7 }),
  }

  const at = (civil) => positionOccupant(guest, { place, base: 0 }, 0, civil)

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
  const { makeBuilding } = await import('../architecture')
  const { facadeLights } = await import('../campus-lighting')

  const { FILL } =
    await import('../../post/components/factory-yard/vendor/yard/theme')

  const { place } = visitFixture({ name: '宁静苑9舍', use: 'dormitory' })
  const b = makeBuilding(place, () => 0)
  const update = facadeLights(b)
  const { mesh } = b.residence
  const { geometry } = mesh

  function illumination(civil) {
    update(civil, 0)

    const result = new Map()

    for (const group of geometry.groups) {
      const material = mesh.material[group.materialIndex]

      if (material === FILL.glass) continue

      for (let j = group.start; j < group.start + group.count; j += 6) {
        const vertex = geometry.index.getX(j)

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
    expect(brightness).toBeLessThan(study.get(pane) * 0.3)
  }

  expect(illumination(26)).toEqual(late)
  expect(illumination(24 + 7.25)).toEqual(study)
})

it('三盏夜间小灯能分布在不同立面，同一晚的窗不会重新抽取', async () => {
  const { makeBuilding } = await import('../architecture')
  const { facadeLights } = await import('../campus-lighting')

  const { place } = visitFixture({
    name: '明理苑5舍',
    use: 'dormitory',
    levels: 6,
    height: 19.8,
  })

  const b = makeBuilding(place, () => 0)
  const update = facadeLights(b)
  const { mesh, panes } = b.residence
  let dispersed = 0

  for (let night = 0; night < 30; night++) {
    update(night * 24 + 25, night)

    const { index, groups } = mesh.geometry

    if (groups[0].count !== 18) continue

    const lit = Array.from(
      { length: 3 },
      (_, i) => index.getX(groups[0].start + i * 6) / 6,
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
