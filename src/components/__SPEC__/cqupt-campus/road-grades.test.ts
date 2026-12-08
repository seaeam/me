import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'

const campus = makeCampus(
  JSON.parse(readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8')),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
)

const field = requiredFixture(campus.fields.find((f) => f.floodlit))

function surveyLanes(
  nearby = (x: number, y: number) =>
    Math.hypot(x - field.center[0], y - field.center[1]) <= 95,
  interval = 1,
) {
  const { elevation, roads } = campus
  let peak = 0
  let camber = 0
  let distance = 0

  for (const road of roads.filter((r) =>
    ['service', 'residential', 'unclassified', 'secondary'].includes(r.use!),
  )) {
    for (const [i, b] of road.points.slice(1).entries()) {
      const a = road.points[i]

      const dx = b[0] - a[0],
        dy = b[1] - a[1]

      const length = Math.hypot(dx, dy)
      const slices = Math.ceil(length / interval)

      for (let k = 1; k <= slices; k++) {
        const x = a[0] + (dx * k) / slices,
          y = a[1] + (dy * k) / slices

        if (!nearby(x, y)) continue

        distance += length / slices

        const offsetX = (dy * 1.45) / length,
          offsetY = (dx * 1.45) / length

        if ((k * length) / slices > 12 && ((slices - k) * length) / slices > 12)
          camber = Math.max(
            camber,
            Math.abs(
              elevation(x - offsetX, y + offsetY) -
                elevation(x + offsetX, y - offsetY),
            ) / 2.9,
          )

        for (const lane of [-3.35, -1.45, 0, 1.45, 3.35]) {
          const px = x - (dy * lane) / length,
            py = y + (dx * lane) / length

          const rise =
            elevation(px, py) - elevation(px - dx / slices, py - dy / slices)

          peak = Math.max(peak, Math.abs(rise) / (length / slices))
        }
      }
    }
  }

  return { peak, distance, camber }
}

it('球场周边的双向车道和人行道从一个台面经过另一个台面时没有陡坎', () => {
  const { distance, peak } = surveyLanes()

  expect(distance).toBeGreaterThan(400)
  expect(peak).toBeLessThan(0.2)
})

it('直路上横跨双向车辙的坡度低于百分之四', () => {
  expect(surveyLanes().camber).toBeLessThan(0.04)
})

it('沿四座运动场地外围走完一圈，切过太极场地包围盒的弯道仍能通车', () => {
  const fields = campus.fields.filter(
    (f) => f.floodlit || f.basins || f.use!.includes('soccer'),
  )

  const { peak, distance } = surveyLanes((x, y) =>
    fields.some(
      ({ box }) =>
        x >= box.minX - 25 &&
        x <= box.maxX + 25 &&
        y >= box.minY - 25 &&
        y <= box.maxY + 25,
    ),
  )

  expect(distance).toBeGreaterThan(1400)
  expect(peak).toBeLessThan(0.32)
})

it('泳池东侧车轮沿池岸边缘行驶时，每隔十厘米采样都没有突然抬升', () => {
  const { box } = campus.fields.find((f) => f.basins)!

  const { peak, distance, camber } = surveyLanes(
    (x, y) =>
      x > box.maxX && x < box.maxX + 9 && y > box.minY - 6 && y < box.maxY + 6,
    0.1,
  )

  expect(distance).toBeGreaterThan(85)
  expect(peak).toBeLessThan(0.2)
  expect(camber).toBeLessThan(0.04)
})
