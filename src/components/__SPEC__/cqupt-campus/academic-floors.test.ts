// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import { Mesh, type BufferAttribute, Raycaster, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const { besideStair } =
  await import('@/components/cqupt-campus/world/buildings/stairs')

const { byDoor } =
  await import('@/components/cqupt-campus/world/buildings/visit-room')

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const visits = new Map(
  makeTraffic(campus)
    .filter((a) => a.visit)
    .map((a) => [a.visit!.place, a.visit]),
)

const floors: [string, string[]][] = [
  [
    '第九教学楼',
    [
      'timetable-displays',
      'projection-console',
      'peer-tables',
      'writing-stations',
      'quiet-desks',
      'course-reserves',
    ],
  ],
  [
    '第八教学楼',
    [
      'pinup-walls',
      'portfolio-racks',
      'media-lockers',
      'projection-console',
      'peer-tables',
      'pinup-walls',
      'quiet-desks',
    ],
  ],
  ['第二教学楼', ['course-reserves', 'quiet-desks', 'writing-stations']],
  [
    '第三教学楼',
    [
      'writing-stations',
      'course-reserves',
      'peer-tables',
      'projection-console',
      'quiet-desks',
    ],
  ],
  [
    '第四教学楼',
    ['projection-console', 'peer-tables', 'group-displays', 'writing-stations'],
  ],
  [
    '第五教学楼',
    [
      'peer-tables',
      'writing-stations',
      'pinup-walls',
      'peer-tables',
      'course-reserves',
    ],
  ],
  ['长波楼', ['sensor-turntable', 'project-files', 'reference-bench']],
  [
    '经济管理学院',
    [
      'visitor-desk',
      'project-files',
      'reference-bench',
      'peer-tables',
      'presentation-boards',
      'course-reserves',
    ],
  ],
  [
    '通信学院和逸夫楼',
    ['forum-check-in', 'presentation-boards', 'patch-racks', 'reference-bench'],
  ],
]

it.each(floors)(
  '%s 每一层都有相应用途，布置避开楼梯、入口和内院',
  (name, expected) => {
    const place = campus.buildings.find((p) => p.name === name)!
    const b = makeBuilding(place, campus.elevation, visits.get(place))

    openSection(b, true)
    assert(b.section)
    b.group.updateMatrixWorld(true)
    expect(b.section.floors).toHaveLength(expected.length)

    const layouts = new Set()

    for (const [i, key] of expected.entries()) {
      const floor = b.section.floors[i]
      const feature = floor.getObjectByName(key)!

      expect(feature, `${name} ${i + 1}F ${key}`).toBeDefined()

      const sample = b.section.visitors.filter(
        (p) => p.floor === i + 1 && p.seat,
      )

      expect(sample.length).toBeGreaterThan(1)

      const desks = floor.getObjectByName('partitions')

      const partition = desks?.children.find(
        (m) => m instanceof Mesh && m.userData.fill,
      )

      expect(partition).toBeDefined()

      assert(partition instanceof Mesh)

      const vertices: BufferAttribute = partition.geometry.attributes.position

      layouts.add(
        Array.from(vertices.array)
          .filter((_, n) => n % 3 !== 1)
          .map((x) => Math.round(10 * x))
          .join(','),
      )

      const xyz = new Vector3()

      feature.traverse((m) => {
        if (!(m instanceof Mesh) || !m.userData.fill) return

        const points = m.geometry.attributes.position

        for (let n = 0; n < points.count; n++) {
          xyz.fromBufferAttribute(points, n).applyMatrix4(m.matrixWorld)

          const p: [number, number] = [xyz.x, xyz.z]

          if (
            !contains(p, place.rings[0]) ||
            place.rings.slice(1).some((h) => contains(p, h)) ||
            besideStair(b.section!.stairs!, ...p) ||
            (i === 0 && byDoor(b.entrance!, ...p))
          )
            throw Error(`${name} ${i + 1}F ${key} ${p}`)
        }
      })
    }

    expect(layouts.size, '不同楼层的房间围合与大小').toBe(expected.length)
  },
)

it.each(['第八教学楼', '第五教学楼'])(
  '%s 没有街道访客时，一层教室和教具仍给可进入的门厅留出通路',
  (name) => {
    const place = campus.buildings.find((p) => p.name === name)!
    const b = makeBuilding(place, campus.elevation)

    openSection(b, true)
    assert(b.section)

    const pieces = b.section.floors[0].getObjectByName('inside')!
    const xyz = new Vector3()

    pieces.traverse((m) => {
      if (!(m instanceof Mesh) || !m.userData.fill) return

      for (let i = 0; i < m.geometry.attributes.position.count; i++) {
        xyz.fromBufferAttribute(m.geometry.attributes.position, i)
        expect(byDoor(b.entrance!, xyz.x, xyz.z), m.parent!.name).toBe(false)
      }
    })
  },
)

it.each([
  ['长波楼', 1, 'testingBoard'],
  ['长波楼', 2, 'sortingFiles'],
  ['长波楼', 3, 'typingNotes'],
  ['第八教学楼', 1, 'viewingExhibit'],
  ['通信学院和逸夫楼', 3, 'testingBoard'],
])('%s %i 层可以看到使用本层设备的 %s 动作', (name, floor, detail) => {
  const place = campus.buildings.find((p) => p.name === name)!
  const b = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(b, true)
  assert(b.section)

  const people = b.section.visitors.filter(
    (p) => p.floor === floor && p.standing,
  )

  const activities = new Set()

  for (const person of people)
    for (let t = 0; t < 100; t += 1.2) {
      const pose = person.play!(t, 10)

      activities.add(pose.detail ?? pose.activity)
    }

  expect(activities).toContain(detail)
})

it.each([
  [1, 'workbenches'],
  [2, 'office-desks'],
  [3, 'office-desks'],
])('长波楼第%i层的科研与办公房间位于教学翼旁', (level, model) => {
  const place = campus.buildings.find((p) => p.name === '长波楼')!
  const b = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(b, true)
  assert(b.section)

  const floor = b.section.floors[level - 1]

  expect(floor.getObjectByName(model)).toBeDefined()
  expect(floor.getObjectByName('paired-class-desks')).toBeDefined()
})

it.each([
  ['长波楼', 2, 'project-files'],
  ['第八教学楼', 2, 'portfolio-racks'],
  ['通信学院和逸夫楼', 2, 'presentation-boards'],
])('%s %i 层使用 %s 时双脚一直在桌架外侧', (name, level, fixture) => {
  const place = campus.buildings.find((p) => p.name === name)!
  const building = makeBuilding(place, campus.elevation, visits.get(place))

  openSection(building, true)
  assert(building.section)
  building.group.updateMatrixWorld(true)

  const layer = building.section.floors[level - 1]

  const fittings = layer
    .getObjectByName(fixture)!
    .children.filter((n) => n instanceof Mesh && n.userData.fill)

  const actor = building.section.visitors.find(
    (p) => p.floor === level && p.standing && p.play,
  )!

  expect(actor).toBeDefined()

  const down = new Vector3(0, -1, 0),
    ray = new Raycaster(),
    origin = new Vector3()

  for (let s = 0; s <= 40; s += 0.16) {
    const p = actor.play!(s, 10)

    for (const [dx, dy] of [
      [0, 0],
      [0.14, 0],
      [-0.14, 0],
      [0, 0.14],
      [0, -0.14],
    ]) {
      ray.set(
        origin.set(p.x + dx, building.base + layer.position.y + 2, p.y + dy),
        down,
      )
      expect(ray.intersectObjects(fittings).length, `${fixture} ${s}`).toBe(0)
    }
  }
})

it.each([
  ['第五教学楼', 2],
  ['第八教学楼', 5],
])(
  '%s %i 楼的分组作业室有面对面用桌的座位，两侧留出到后门的通道',
  (name, level) => {
    const place = campus.buildings.find((p) => p.name === name)!
    const b = makeBuilding(place, campus.elevation, visits.get(place))

    openSection(b, true)
    assert(b.section)
    b.group.updateMatrixWorld(true)

    const floor = b.section.floors[level - 1],
      tables = floor.getObjectByName('team-worktables')!

    expect(tables).toBeDefined()

    const actors = b.section.visitors.filter(
      (p) => p.floor === level && p.classWalk && !p.studySeat,
    )

    const headings = new Set(),
      ray = new Raycaster(),
      origin = new Vector3(),
      down = new Vector3(0, -1, 0)

    const meshes = tables.children.filter(
      (m) => m instanceof Mesh && m.userData.fill,
    )

    const z = b.base + floor.position.y

    for (const a of actors) {
      const [x, y, h] = a.seat

      ray.set(
        origin.set(x + 0.72 * Math.cos(h), z + 1.5, y + 0.72 * Math.sin(h)),
        down,
      )
      if (!ray.intersectObjects(meshes).length) continue

      headings.add(Math.cos(h) > 0 ? 1 : -1)

      const walk = a.classWalk!(12.9, b.place, level)!

      assert(walk && 'route' in walk)

      const path = walk.route

      for (let dist = 0.56; dist < path.length; dist += 0.14) {
        const p = path.at(dist)

        ray.set(origin.set(p.x, z + 1.5, p.y), down)
        expect(ray.intersectObjects(meshes).length).toBe(0)
      }
    }

    expect(headings.size).toBe(2)
  },
)
