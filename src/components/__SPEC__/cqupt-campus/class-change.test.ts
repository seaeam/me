// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import type { SceneRoute } from '@/components/cqupt-campus/renderer/scene-types'
import assert from 'node:assert/strict'
import { type Group, type Object3D, Mesh, Ray, Vector3 } from 'three'
import type { Building } from '@/components/cqupt-campus/world/buildings/architecture'
import type { SectionOccupant } from '@/components/cqupt-campus/world/buildings/section-occupant'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { visitFixture } from './visit-fixture'

configure({ colors: {}, locale: 'zh', present() {} })

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

// Some furniture meshes span an entire floor. Index their drawn triangles
// once so every student and every 15 cm of aisle can still be checked.
function furnitureHeight(layer: Object3D) {
  const cells = new Map<string, Vector3[][]>()
  const cell = (n: number) => Math.floor(n / 2)

  layer.getObjectByName('inside')!.traverse((mesh) => {
    if (!(mesh instanceof Mesh) || !mesh.userData.fill) return

    const { index, attributes } = mesh.geometry

    const vertices = Array.from({ length: attributes.position.count }, (_, i) =>
      mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld),
    )

    const at = (i: number) => vertices[index ? index.getX(i) : i]
    const count = index?.count ?? vertices.length

    for (let i = 0; i < count; i += 3) {
      const a = at(i),
        b = at(i + 1),
        c = at(i + 2)

      const triangle = [a, b, c]
      const maxX = cell(Math.max(a.x, b.x, c.x))
      const maxZ = cell(Math.max(a.z, b.z, c.z))

      for (let x = cell(Math.min(a.x, b.x, c.x)); x <= maxX; x++) {
        for (let z = cell(Math.min(a.z, b.z, c.z)); z <= maxZ; z++) {
          const key = x + ',' + z

          if (!cells.has(key)) cells.set(key, [])

          cells.get(key)!.push(triangle)
        }
      }
    }
  })

  const ray = new Ray(new Vector3(), new Vector3(0, -1, 0))
  const hit = new Vector3()

  return (x: number, top: number, z: number) => {
    ray.origin.set(x, top, z)

    let highest = -Infinity

    for (const [a, b, c] of cells.get(cell(x) + ',' + cell(z)) ?? []) {
      if (ray.intersectTriangle(a, b, c, false, hit))
        highest = Math.max(highest, hit.y)
    }

    return highest
  }
}

describe.each([
  ['第二教学楼', 'tiered-seating'],
  ['第四教学楼', 'teaching-display'],
  ['第五教学楼', 'group-displays'],
  ['第八教学楼', 'computer-desks'],
])('%s', (name, piece) => {
  let building: Building, layer: Group, students: SectionOccupant[]

  beforeAll(async () => {
    const { makeBuilding, openSection } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const place = campus.buildings.find((p) => p.name === name)!
    const floor = place.teachingLevel ?? 1

    building = makeBuilding(place, campus.elevation)
    openSection(building, true)
    assert(building.section)
    layer = building.section.floors[floor - 1]
    students = building.section.visitors.filter(
      (p) => p.floor === floor && p.classWalk,
    )
    expect(layer.getObjectByName(piece)).toBeDefined()
    expect(students.length).toBeGreaterThanOrEqual(8)
  })

  function sample(civil: number) {
    return students.map((s) => positionOccupant(s, building, 0, civil))
  }

  it('午间只留自习生，其余学生从教室后门离开，下午回到原座', () => {
    expect(sample(11.6).every((p) => !p.hidden && p.activity === 'class')).toBe(
      true,
    )

    const noon = sample(12.9)

    expect(noon.map((p) => !p.hidden || p.detail === 'washroomBreak')).toEqual(
      students.map((s) => s.studySeat),
    )

    const student = students.find((s) => !s.studySeat)!
    const track = []

    for (let minute = 0; minute <= 125; minute += 0.25) {
      track.push(
        positionOccupant(student, building, 0, 11 + 55 / 60 + minute / 60),
      )
    }

    const leave = track.filter((p) => !p.hidden && p.activity === 'leave')
    const enter = track.filter((p) => !p.hidden && p.activity === 'enter')

    expect(leave.length).toBeGreaterThan(2)
    expect(enter.length).toBeGreaterThan(2)

    const door = leave.at(-1)!

    expect(
      Math.hypot(door.x - student.seat[0], door.y - student.seat[1]),
    ).toBeGreaterThan(1)
    expect(Math.hypot(door.x - enter[0].x, door.y - enter[0].y)).toBeLessThan(
      0.35,
    )

    for (let i = 1; i < track.length; i++) {
      const previous = track[i - 1],
        current = track[i]

      if (previous.hidden || current.hidden) continue

      expect(
        Math.hypot(current.x - previous.x, current.y - previous.y),
      ).toBeLessThan(0.16)
    }

    expect(track.at(-1)!.activity).toBe('class')
    expect(student.group.position.x).toBeCloseTo(student.seat[0])
    expect(student.group.position.z).toBeCloseTo(student.seat[1])
  })

  it('上下课与自习进出共用过道时，学生始终保持间距', () => {
    let closest = Infinity
    let closestAt

    for (const start of [7, 11 + 55 / 60, 13, 20.5, 21.5, 24 + 7, 24 + 20.5]) {
      for (let minute = 0; minute < 60; minute += 0.25) {
        const time = start + minute / 60
        const poses = sample(time).filter((p) => !p.hidden)

        for (const [i, a] of poses.entries()) {
          for (let j = i + 1; j < poses.length; j++) {
            const b = poses[j]

            if (!a.speed && !b.speed) continue

            const squared = (a.x - b.x) ** 2 + (a.y - b.y) ** 2

            if (squared < closest) {
              closest = squared
              closestAt = time
            }
          }
        }
      }
    }

    expect(closestAt).toBeDefined()
    expect(
      Math.sqrt(closest),
      '过道内最近距离出现在 ' + closestAt,
    ).toBeGreaterThan(0.4)
  })

  it('每个离席座位到门口的通道都避开了桌椅和显示屏', () => {
    building.group.updateMatrixWorld(true)

    const height = furnitureHeight(layer)

    for (const guest of students.filter((s) => !s.studySeat)) {
      const path = positionOccupant(guest, building, 0, 12.9).route

      for (let d = 0.56; d < path!.length; d += 0.15) {
        const point = path!.at(d)

        const feet =
          building.base + layer.position.y + (path as SceneRoute).heightAt!(d)

        const surface = height(point.x, feet + 1.7, point.y)

        expect(surface - feet, '家具挡住通道 ' + d).toBeLessThan(0.17)
      }
    }
  })
})

it('午休离场后教学楼只保留自习用灯，下午课前逐批恢复；短课间留灯', async () => {
  const { litWindows } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const { place } = visitFixture()

  const light = (h: number, m: number) =>
    litWindows(place, h + m / 60, 0, 100, 1)

  const full = light(11, 40)

  expect(light(11, 5)).toBe(full)
  expect(light(11, 55)).toBe(full)
  expect(light(12, 5)).toBeLessThan(full)
  expect(light(12, 55)).toBeGreaterThan(0)
  expect(light(12, 55)).toBeLessThan(light(12, 5))
  expect(light(13, 52)).toBeGreaterThan(light(12, 55))
  expect(light(14, 0)).toBe(full)
  expect(light(22, 0)).toBe(0)
})

it('午休选中正在离席的学生，虚线从脚下沿过道到门口；回来时指向原座，坐下即收起', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { selectedRoute } =
    await import('@/components/cqupt-campus/renderer/selected-route')

  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const s = b.section.visitors.find(
    (g) => g.floor === 2 && g.studySeat === false,
  )!

  let door

  for (const activity of ['leave', 'enter']) {
    let pose: ReturnType<typeof positionOccupant> | undefined

    for (let m = 0; m < 125; m += 0.25) {
      pose = positionOccupant(s, b, 0, 11 + 55 / 60 + m / 60)
      if (!pose.hidden && pose.activity === activity && pose.speed > 0) break
    }

    expect(pose!.route).toBeDefined()

    const h = (x: number, y: number, d = 0) =>
      b.base + s.layer.position.y + (pose!.route as SceneRoute).heightAt!(d)

    const guide = selectedRoute(pose!.route!, h, 'student')

    try {
      guide.update(pose, 0)
      expect(guide.line.visible).toBe(true)

      const points = guide.line.geometry.attributes.instanceStart

      expect(points.getX(0)).toBeCloseTo(s.group.position.x, 4)
      expect(points.getZ(0)).toBeCloseTo(s.group.position.z, 4)
      expect(points.getY(0)).toBeCloseTo(
        s.group.position.y + s.layer.position.y + 0.24,
        4,
      )

      const end = pose!.route!.at(pose!.returning ? 0 : pose!.route!.length)

      expect(points.getX(points.count - 32) - 1.1).toBeCloseTo(end.x, 4)
      if (activity === 'leave') door = end
      else {
        expect(end.x).toBeCloseTo(s.seat[0])
        expect(end.y).toBeCloseTo(s.seat[1])
        assert(door)
        expect(Math.hypot(door.x - end.x, door.y - end.y)).toBeGreaterThan(1)
      }
    } finally {
      guide.dispose()
    }
  }

  expect(positionOccupant(s, b, 0, 14.5).route).toBeFalsy()
})

it('换课时有足够时间走到门口的学生才离座，连堂短休全班留在原位', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const students = b.section.visitors.filter((s) => s.floor === 1)
  let trips = 0

  for (const person of students) {
    const sample = (minute: number) =>
      positionOccupant(person, b, 0, 9 + minute / 60)

    const short = positionOccupant(person, b, 0, 8 + 48 / 60)

    expect(short).toMatchObject({
      hidden: false,
      activity: 'shortBreak',
      speed: 0,
    })

    let moving = false,
      offFloor = false

    for (let minute = 40; minute < 75; minute += 0.25) {
      const pose = sample(minute)

      moving ||= !pose.hidden && pose.speed > 0
      offFloor ||= !!pose.hidden
    }

    if (moving) {
      expect(offFloor).toBe(true)
      trips++
    }
  }

  expect(trips).toBeGreaterThan(0)
})

it('自习生在开门后由门口走到座位，晚上在熄灯前沿原路退场，周末也遵循这个时序', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const s = b.section.visitors.find((p) => p.studySeat)!

  for (const day of [0, 24]) {
    const sequence = []

    for (const start of [7, 21]) {
      for (let minute = 0; minute <= 30; minute += 0.5) {
        const p = positionOccupant(s, b, 0, day + start + minute / 60)

        sequence.push(p.hidden ? 'hidden' : p.activity)
      }
    }

    expect(sequence).toContain('enter')
    expect(sequence).toContain('leave')
    expect(sequence.at(-1)).toBe('hidden')
    expect(positionOccupant(s, b, 0, day + 12.8)).toMatchObject({
      hidden: false,
      activity: 'selfStudy',
    })
  }
})

it('九教末节晚课的学生可以走完离场路线，停止开放时仍在过道上的人继续走到门口', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const place = campus.buildings.find((p) => p.name === '第九教学楼')!
  const building = makeBuilding(place, campus.elevation)

  openSection(building, true)
  assert(building.section)

  const students = building.section.visitors.filter((p) => p.floor === 1)

  expect(students.length).toBeGreaterThan(0)
  for (const student of students) {
    let last

    for (let minute = 29; minute < 105; minute += 0.25) {
      const pose = positionOccupant(student, building, 0, 22 + minute / 60)

      if (pose.hidden) break

      last = pose
    }

    assert(last)
    expect(last.activity).toBe('leave')
    expect(last.route!.length - last.distance!).toBeLessThan(0.1)
    expect(positionOccupant(student, building, 0, 23.75).hidden).toBe(true)
  }
})
