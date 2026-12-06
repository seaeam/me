import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { parseCampusCollection } from '@/components/cqupt-campus/kernel/geo-types'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'

const geometry = (file: string): unknown =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + file + '.geojson', 'utf8'),
  )

it('主图和图集接入投影后保留风雨操场的匹配估高以及室内楼层', () => {
  const campus = parseCampusCollection(geometry('campus'))
  const atlas = parseCampusCollection(geometry('atlas'))
  const model = makeCampus(campus, table, atlas)
  const hall = model.buildings.find((p) => p.name === '风雨操场')

  expect(hall).toBeDefined()
  expect(hall?.heightSource).toBe('satellite')
  expect(hall && atlas.matchedHeights?.[hall.id]).toBe(hall?.height)
  expect(hall?.sportsFloors).toEqual(['table-tennis', 'basketball'])
})

const table = readFileSync(
  'src/components/cqupt-campus/data/terrain.csv',
  'utf8',
)

it('没有匹配高度表的合法空图集可以和真实主图一起绘制', () => {
  const campus = parseCampusCollection(geometry('campus'))

  const atlas = parseCampusCollection({
    type: 'FeatureCollection',
    features: [],
  })

  expect(makeCampus(campus, table, atlas).buildings.length).toBeGreaterThan(100)
})

it.each([
  { type: 'FeatureCollection', features: null },
  { type: 'FeatureCollection', features: [], matchedHeights: { hall: '12m' } },
  {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'gate',
        properties: { kind: 'monument' },
        geometry: { type: 'Point', coordinates: [106, '29'] },
      },
    ],
  },
  {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'road',
        properties: { kind: 'road' },
        geometry: { type: 'Point', coordinates: [106, 29] },
      },
    ],
  },
])('无效图集在进入模型前返回资料错误', (source) => {
  expect(() => parseCampusCollection(source)).toThrow()
})
