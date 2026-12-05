// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { courtAxes } from '../court'
import { makeCampus } from '../model'

configure({ colors: {}, locale: 'zh', present() {} })

const { swimmingPools } = await import('../campus-scenery')

const campus = makeCampus(
  JSON.parse(readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8')),
  readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
)

const field = campus.fields.find((f) => f.name === '游泳池')
const { group } = swimmingPools(field, campus.elevation)
const { point } = courtAxes(field.frame)

group.updateMatrixWorld(true)

function surface(u, v) {
  const [x, z] = point(u, v)
  const ray = new Raycaster(new Vector3(x, 1000, z), new Vector3(0, -1, 0))

  return ray.intersectObject(group, true).find((h) => h.object.userData.fill)
    ?.object.userData.fill
}

it('东池以北的弧形小池有独立水面，凹入的岸边和两池之间可步行', () => {
  expect(surface(0.91, 0.23)).toBe('sea')
  expect(surface(0.84, 0.25)).toBe('sea')
  expect(surface(0.84, 0.15)).toBe('deck')
  expect(surface(0.78, 0.21)).toBe('deck')
})

it('两座长池端墙错开，西池北端和东池南端各伸出一截', () => {
  expect(surface(0.735, 0.75)).toBe('sea')
  expect(surface(0.735, 0.18)).toBe('deck')
  expect(surface(0.112, 0.75)).toBe('deck')
  expect(surface(0.112, 0.18)).toBe('sea')
})

it('两个长池各有十条居中的泳道标线，两端各留两米并画出转身横线', () => {
  const stripes = group.getObjectByName('pool-lane-markings')

  expect(stripes).toBeDefined()

  const { instanceStart, instanceEnd } = stripes.children[0].geometry.attributes

  const lengths = Array.from({ length: instanceStart.count }, (_, i) => {
    const start = new Vector3().fromBufferAttribute(instanceStart, i)
    const end = new Vector3().fromBufferAttribute(instanceEnd, i)

    return start.distanceTo(end)
  })

  expect(lengths.filter((n) => n > 45 && n < 47)).toHaveLength(20)
  expect(lengths.filter((n) => Math.abs(n - 1) < 0.001)).toHaveLength(40)
  expect(lengths).toHaveLength(60)
})
