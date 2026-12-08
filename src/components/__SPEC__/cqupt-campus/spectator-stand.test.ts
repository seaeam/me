// @vitest-environment jsdom
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'

configure({ colors: {}, locale: 'zh', present() {} })

const { spectatorStand } =
  await import('@/components/cqupt-campus/world/sports/spectator-stand')

const model = makeCampus(
  JSON.parse(readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8')),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
)

const field = requiredFixture(model.fields.find((f) => f.name === '太极运动场'))
const stand = spectatorStand(field, model.elevation)

stand.updateMatrixWorld(true)

function heightAt(name: string, x: number, z: number) {
  const ray = new Raycaster(new Vector3(x, 1000, z), new Vector3(0, -1, 0))

  return ray.intersectObject(stand.getObjectByName(name)!, true)[0]?.point.y
}

it('太极西看台顶棚覆盖影像中的四个檐角，到南北两端外即收边', () => {
  for (const [x, z] of [
    [100.2, -487.5],
    [121.6, -487.3],
    [121.6, -343.6],
    [99.6, -344.5],
  ] as const) {
    expect(heightAt('canopy', x, z)).toBeGreaterThan(model.elevation(x, z) + 4)
  }

  expect(heightAt('canopy', 110, -490)).toBeUndefined()
  expect(heightAt('canopy', 110, -341)).toBeUndefined()
})

it('从南北两端侧看均能击中整段顶棚的檐口厚度', () => {
  for (const [inside, outside, dir] of [
    [-487, -491, 1],
    [-345, -340, -1],
  ] as const) {
    const x = 112
    const height = heightAt('canopy', x, inside)

    const ray = new Raycaster(
      new Vector3(x, height - 0.1, outside),
      new Vector3(0, 0, dir),
    )

    expect(
      ray.intersectObject(stand.getObjectByName('canopy')!, true)[0]?.distance,
    ).toBeLessThan(4)
  }
})

it('西侧道路和路灯位于悬挑檐下，座区和主席台均落在车道外', async () => {
  const { streetLights } =
    await import('@/components/cqupt-campus/world/campus-scenery')

  const { contains } =
    await import('@/components/cqupt-campus/kernel/footprint')

  const lamps = streetLights(model).posts.filter(([x, z]) =>
    contains([x, z], field.standRoof!),
  )

  expect(lamps.length).toBeGreaterThan(0)
  for (const [x, z] of lamps) {
    expect(heightAt('canopy', x, z) - model.elevation(x, z)).toBeGreaterThan(
      4.4,
    )
    expect(heightAt('seating-tiers', x, z)).toBeUndefined()
  }

  for (const z of [-477, -442, -410, -377]) {
    expect(
      heightAt('canopy', 101, z) - model.elevation(101, z),
    ).toBeGreaterThan(4.4)
    expect(heightAt('seating-tiers', 101, z)).toBeUndefined()
    expect(heightAt('rostrum', 101, z)).toBeUndefined()
  }

  const stage = heightAt('rostrum', 120, -415)

  expect(stage).toBeGreaterThan(model.elevation(...field.center))
  expect(heightAt('seating-tiers', 113, -415)).toBeGreaterThan(stage)
})

it('看台支柱两向都有厚度，柱脚落在靠路一侧的实际地面', () => {
  const feet: Vector3[][] = []

  stand.getObjectByName('canopy')!.traverse((node) => {
    if (!node.userData.fill) return

    const points = meshFixture(node).geometry.attributes.position

    for (let i = 0; i < points.count; i++) {
      const p = new Vector3().fromBufferAttribute(points, i)

      if (Math.abs(p.y - model.elevation(p.x, p.z)) > 0.1) continue

      let foot = feet.find((group) => group[0].distanceTo(p) < 1)

      if (!foot) {
        foot = []
        feet.push(foot)
      }

      foot.push(p)
    }
  })
  expect(feet.length).toBeGreaterThan(7)
  for (const foot of feet)
    for (const axis of ['x', 'z'] as const) {
      const values = foot.map((p) => p[axis])

      expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.2)
    }
})
