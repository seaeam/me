import { loadCampusModel } from './read-campus-geometry'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'

const campus = loadCampusModel()

it('地图地标共用米制平面坐标，山地高程在相邻采样点之间连续', () => {
  const centroid = campus.buildings.find((b) => b.name === '数字图书馆')!.center

  expect(centroid[0]).toBeGreaterThan(-210)
  expect(centroid[0]).toBeLessThan(-100)
  expect(centroid[1]).toBeLessThan(-575)
  expect(campus.elevation(-487.5, -925)).toBeCloseTo(
    (campus.samples[0][0] + campus.samples[0][1]) / 2,
  )
  expect(campus.fields.filter((b) => b.name === '太极运动场')).toHaveLength(1)
})

it('宿舍剖面至少覆盖校方资料中已确认的楼层', () => {
  for (const name of ['明理苑1舍', '兴业苑1舍']) {
    const hall = requiredFixture(campus.buildings.find((p) => p.name === name))

    expect(hall.levels, name).toBeGreaterThanOrEqual(6)
    expect(hall.height, name).toBeGreaterThanOrEqual(6 * 3)
  }
})
