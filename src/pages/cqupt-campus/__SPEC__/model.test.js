import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '../model'

function loadCampus() {
  const source = readFileSync(
    'public/media/cqupt-campus/campus.geojson',
    'utf8',
  )

  const terrain = readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8')

  return makeCampus(JSON.parse(source), terrain)
}

it('保留九教的内院和地图记录的六层高度依据', () => {
  const college = loadCampus().buildings.find(
    (place) => place.name === '第九教学楼',
  )

  expect(college.rings.length).toBe(2)
  expect(college.levels).toBe(6)
  expect(college.height).toBeGreaterThan(12)
})

it('地图地标共用米制平面坐标，山地高程在相邻采样点之间连续', () => {
  const campus = loadCampus()
  const centroid = campus.buildings.find((b) => b.name === '数字图书馆').center

  expect(centroid[0]).toBeGreaterThan(-210)
  expect(centroid[0]).toBeLessThan(-100)
  expect(centroid[1]).toBeLessThan(-575)
  expect(campus.elevation(-487.5, -925)).toBeCloseTo(
    (campus.samples[0][0] + campus.samples[0][1]) / 2,
  )
  expect(campus.fields.filter((b) => b.name === '太极运动场')).toHaveLength(1)
})
