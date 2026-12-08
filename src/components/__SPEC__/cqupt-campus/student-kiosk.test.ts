// @vitest-environment jsdom
import type { Object3D } from 'three'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Box3, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: (s) => ({ width: 50 * s.length }),
      clearRect() {},
      fillText() {},
    }),
  }),
})

const data = (name: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

const model = makeCampus(
  data('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  data('atlas'),
)

const traffic = makeTraffic(model)

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

it.each([
  '数字图书馆',
  '第二教学楼',
  '第三教学楼',
  '第四教学楼',
  '经济管理学院',
])('%s 的入口大厅有带屏幕和出纸口的终端，操作区留空', (name) => {
  const place = requiredFixture(model.buildings.find((p) => p.name === name))
  const visit = traffic.find((a) => a.visit?.place === place)!.visit
  const building = makeBuilding(place, model.elevation, visit)

  openSection(building, true)
  building.group.updateMatrixWorld(true)

  const { floors, services, kioskBay } = building.section!

  expect(services).toContain('student-kiosk')
  expect(kioskBay).toHaveLength(4)

  const [back, right, , front] = requiredFixture(kioskBay)

  const at = (u: number, v: number) =>
    back.map((n, i: number) => n + u * (right[i] - n) + v * (front[i] - n))

  const dist = (p: number[], q: number[]) =>
    Math.hypot(p[0] - q[0], p[1] - q[1])

  expect(dist(at(0.5, 0.5), visit!.door)).toBeLessThan(12)

  const center = (part: string) =>
    new Box3()
      .setFromObject(floors[0].getObjectByName(part)!)
      .getCenter(new Vector3())

  const screen = center('kiosk-screen'),
    slot = center('kiosk-paper-tray')

  expect(screen.y - slot.y).toBeGreaterThan(0.35)
  expect(slot.y - building.base).toBeGreaterThan(0.55)

  const obstacles: Object3D[] = []

  for (const child of floors[0].children) {
    if (child.name === 'person') continue

    child.traverse((object) => {
      if (object.userData.fill) obstacles.push(object)
    })
  }

  const clear = (x: number, z: number) => {
    const ray = new Raycaster(
      new Vector3(x, building.base + 2.4, z),
      new Vector3(0, -1, 0),
      0,
      2.34,
    )

    return (
      contains([x, z], place.rings[0]) &&
      !place.rings.slice(1).some((hole) => contains([x, z], hole)) &&
      ray.intersectObjects(obstacles, false).length === 0
    )
  }

  for (const u of [0.2, 0.5, 0.8])
    for (const v of [0.48, 0.7, 0.9])
      expect(clear(at(u, v)[0], at(u, v)[1])).toBe(true)

  const entry = visit!.local(0, 1.4),
    standing = at(0.5, 0.74)

  function clearWalk(start: number[], end: number[]) {
    const length = dist(start, end)

    const dx = (end[0] - start[0]) / length,
      dz = (end[1] - start[1]) / length

    for (let along = 0; along < length; along += 0.26) {
      for (const side of [-0.43, 0, 0.43]) {
        if (
          !clear(
            start[0] + dx * along - dz * side,
            start[1] + dz * along + dx * side,
          )
        )
          return false
      }
    }

    return true
  }

  const aroundReception = [-3.5, 3.5].map((side) => visit!.local(side, 1.4))

  expect(
    clearWalk(entry, standing) ||
      aroundReception.some(
        (turn) => clearWalk(entry, turn) && clearWalk(turn, standing),
      ),
  ).toBe(true)
  expect(floors.slice(1).every((f) => !f.getObjectByName('kiosk-screen'))).toBe(
    true,
  )
})

it.each(['老图书馆', '第五教学楼'])(
  '%s 的剖面不列出未记录的大厅终端',
  (name) => {
    const place = requiredFixture(model.buildings.find((p) => p.name === name))
    const b = makeBuilding(place, model.elevation)

    openSection(b, true)
    expect(b.section!.services).not.toContain('student-kiosk')
    expect(b.section!.floors[0].getObjectByName('kiosk-screen')).toBeUndefined()
  },
)
