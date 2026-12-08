// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

it('八教 8231 的画板在坐姿手边，画凳到后门的中央通道畅通', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const campus = makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
  )

  const hall = campus.buildings.find((p) => p.name === '第八教学楼')!

  const visit = makeTraffic(campus).find(
    (actor) => actor.visit?.place === hall,
  )?.visit

  const building = makeBuilding(hall, campus.elevation, visit)

  openSection(building, true)
  assert(building.section)
  building.group.updateMatrixWorld(true)

  const { floors, drawingStudio, visitors, storey } = building.section

  expect(drawingStudio?.level).toBe(2)

  const floor = floors[1]

  expect(
    floors.filter((layer) => layer.getObjectByName('drawing-boards')),
  ).toEqual([floor])
  expect(floors[2].getObjectByName('computer-displays')).toBeDefined()

  const students = visitors.filter(
    (v) =>
      v.floor === 2 && contains([v.seat[0], v.seat[1]], drawingStudio!.corners),
  )

  expect(students.length).toBeGreaterThan(2)

  const ray = new Raycaster()
  const down = new Vector3(0, -1, 0)
  const base = building.base + storey

  function height(name: string, x: number, z: number) {
    ray.set(new Vector3(x, base + 3, z), down)

    const hits = ray.intersectObjects(
      floor
        .getObjectByName(name)!
        .children.filter(
          (n) => n instanceof Mesh && !(n instanceof LineSegments2),
        ),
    )

    return hits.length ? hits[0].point.y - base : 0
  }

  for (const {
    seat: [x, z, h],
  } of students) {
    expect(height('studio-stools', x, z)).toBeCloseTo(0.45)
    expect(
      height('drawing-boards', x + 0.53 * Math.cos(h), z + 0.53 * Math.sin(h)),
    ).toBeGreaterThan(0.8)
  }

  const [a, b, , d] = drawingStudio!.corners

  for (let v = 0.24; v < 1; v += 0.06) {
    for (const u of [0.46, 0.5, 0.54]) {
      const [x, z] = a.map((n, i) => n + u * (b[i] - n) + v * (d[i] - n))

      for (const item of ['drawing-boards', 'studio-stools', 'studio-easels'])
        expect(height(item, x, z)).toBe(0)
    }
  }
})
