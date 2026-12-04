// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { contains, makeCampus } from '../model'
import { makeTraffic } from '../simulation'

configure({ colors: {}, locale: 'zh', present() {} })

it('老图书馆入口层可单独取景报告厅，保留同层阅览桌和上层书架', async () => {
  const { makeBuilding, openSection } = await import('../architecture')

  const data = (name) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const old = campus.buildings.find((b) => b.name === '老图书馆')

  const visit = makeTraffic(campus).find(
    (actor) => actor.visit?.place === old,
  ).visit

  const b = makeBuilding(old, campus.elevation, visit)

  openSection(b, true)
  b.group.updateMatrixWorld(true)

  const { floors, teachingRoom: hall } = b.section

  expect(hall).toHaveLength(4)
  expect(hall.every((p) => contains(p, old.rings[0]))).toBe(true)

  const [left, right, , rear] = hall

  const point = (u, v) =>
    left.map((n, i) => n + u * (right[i] - n) + v * (rear[i] - n))

  const door = point(0.5, 1)

  expect(
    Math.hypot(door[0] - visit.door[0], door[1] - visit.door[1]),
  ).toBeLessThan(16)
  expect(floors[0].getObjectByName('reading-desks')).toBeDefined()
  expect(floors[1].getObjectByName('shelves')).toBeDefined()
  expect(floors[1].getObjectByName('lecture-stage')).toBeUndefined()

  const height = (part, u, v) => {
    const [x, z] = point(u, v)

    const ray = new Raycaster(
      new Vector3(x, b.base + 5, z),
      new Vector3(0, -1, 0),
    )

    const meshes = floors[0]
      .getObjectByName(part)
      .children.filter((o) => o.userData.fill)

    return (ray.intersectObjects(meshes)[0]?.point.y ?? b.base) - b.base
  }

  expect(height('lecture-stage', 0.5, 0.09)).toBeGreaterThan(0.25)
  expect(height('lecture-lectern', 0.23, 0.1)).toBeGreaterThan(1)
  expect(height('lecture-stage', 0.5, 0.55)).toBe(0)

  // Scan across the rendered chair backs. The centre and both side aisles
  // stay clear on every row, and all seats have a writing surface in front.
  let rows = 0,
    previous = false,
    seats = 0

  for (let v = 0.22; v < 0.96; v += 0.003) {
    const hasBack = height('lecture-seats', 0.5 - 0.08, v) > 0.75

    if (hasBack && !previous) {
      rows++
      for (const aisle of [0.04, 0.5, 0.96])
        expect(height('lecture-seats', aisle, v)).toBe(0)

      let inSeat = false

      for (let u = 0.025; u < 0.98; u += 0.008) {
        const back = height('lecture-seats', u, v) > 0.75

        if (back && !inSeat) {
          seats++
          expect(height('lecture-tables', u, v - 0.042)).toBeGreaterThan(0.7)
        }

        inSeat = back
      }
    }

    previous = hasBack
  }

  expect(rows).toBeGreaterThan(6)
  expect(seats).toBeGreaterThanOrEqual(100)
  expect(floors[0].getObjectByName('projection-screen')).toBeDefined()
  expect(
    b.section.visitors
      .filter((g) => g.floor === 1)
      .every((g) => !contains(g.seat, hall)),
  ).toBe(true)
})
