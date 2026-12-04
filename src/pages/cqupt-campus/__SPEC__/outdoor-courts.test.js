// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { makeCampus } from '../model'
import { makeTraffic } from '../simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const source = JSON.parse(
  readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
)

const campus = makeCampus(
  source,
  readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
)

const field = campus.fields.find((f) => f.name === '灯光篮球场')

it('灯光篮球场保留九处公开点位，在各自的平整台面布置28米乘15米全场', () => {
  expect(field.courts).toHaveLength(9)

  const [west, east] = [
    Math.min(...field.courts.map((c) => c.center[0])),
    Math.max(...field.courts.map((c) => c.center[0])),
  ]

  expect(east - west).toBeGreaterThan(40)
  expect(east - west).toBeLessThan(42)

  const heights = field.courts.flatMap(({ frame, center }) => {
    const [a, b, c] = frame

    expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(15)
    expect(Math.hypot(c[0] - b[0], c[1] - b[1])).toBeCloseTo(28)

    return [center, ...frame].map((p) => campus.elevation(...p))
  })

  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.02)
})

it('十八副篮圈、球网和场线按相同坐标绘制，投中时球心穿过场上的篮圈', async () => {
  const { outdoorBasketball } = await import('../sports-hall')
  const group = outdoorBasketball(field, campus.elevation)

  const rims =
    group.getObjectByName('basket-rims').children[0].geometry.attributes
      .instanceStart

  const lines =
    group.getObjectByName('court-boundaries').children[0].geometry.attributes
      .instanceStart

  expect(rims.count).toBe(18 * 32)
  expect(lines.count).toBe(9 * 4)
  expect(group.getObjectByName('basket-nets')).toBeDefined()
  expect(group.getObjectByName('court-markings')).toBeDefined()

  const centres = Array.from({ length: 18 }, (_, i) => {
    const box = new Box3()

    for (let j = 0; j < 32; j++)
      box.expandByPoint(new Vector3().fromBufferAttribute(rims, i * 32 + j))

    const c = box.getCenter(new Vector3())

    expect(c.y - campus.elevation(c.x, c.z)).toBeCloseTo(3.05, 2)

    return c
  })

  const traffic = makeTraffic(campus)

  const ball = traffic.find(
    (a) => a.kind === 'ball' && a.pose(0).venue === field.name,
  )

  const shot = ball.pose(9.8)

  expect(
    Math.min(
      ...centres.map((c) =>
        Math.hypot(
          c.x - shot.x,
          c.z - shot.y,
          c.y - campus.elevation(shot.x, shot.y) - shot.altitude,
        ),
      ),
    ),
  ).toBeLessThan(0.005)
})
