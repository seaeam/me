// @vitest-environment jsdom
import { Mesh, type Object3D } from 'three'
import assert from 'node:assert/strict'
import type { TrafficPoint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { visitFixture } from './visit-fixture'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'

configure({ colors: {}, locale: 'zh', present() {} })

function checkTransfer(
  samples: { x: number; y: number; h: number; bend?: number }[],
  seat: readonly [number, number, number, ...(number | undefined)[]],
  direction: 'enter' | 'leave',
) {
  const [sx, sy, heading] = seat
  const trace = direction === 'leave' ? samples : samples.slice().reverse()
  const distance = (p: TrafficPoint) => Math.hypot(p.x - sx, p.y - sy)

  const front = (p: TrafficPoint) =>
    (p.x - sx) * Math.cos(heading) + (p.y - sy) * Math.sin(heading)

  const side = (p: TrafficPoint) =>
    (p.y - sy) * Math.cos(heading) - (p.x - sx) * Math.sin(heading)

  const dock = trace.findIndex((p: TrafficPoint) => distance(p) < 0.005)

  expect(dock).toBeGreaterThanOrEqual(0)

  const moving = trace.slice(dock).filter((p) => distance(p) > 0.015)
  const mid = moving.find((p) => front(p) > 0.09 && front(p) < 0.19)!

  expect(mid, '人物从椅面与椅前站位之间连续起坐').toBeDefined()
  expect(Math.abs(side(mid))).toBeLessThan(0.02)
  expect(Math.cos(mid.h - heading)).toBeGreaterThan(0.995)
  expect(mid.bend).toBeGreaterThan(0.1)
  expect(mid.bend).toBeLessThan(0.9)

  const turned = moving.filter(
    (p) => front(p) > 0.24 && Math.abs(side(p)) < 0.015 && !p.bend,
  )

  expect(turned.length, '人物在椅前站稳，再转身走向过道').toBeGreaterThan(3)
  expect(turned.some((p) => Math.cos(p.h - heading) < 0.8)).toBe(true)
}

it('门厅访客走到椅前转向，面朝桌面坐下，离开时先站起再转向出口', () => {
  const { visitor: student } = visitFixture({ name: '数字图书馆' })

  const seat: [number, number, number] = [
    ...student.visit.seat,
    student.visit.chairHeading,
  ]

  const trace = Array.from({ length: 3000 }, (_, i) => student.pose(i / 50))
  const at = trace.findIndex((p) => p.seated)

  expect(at).toBeGreaterThan(0)
  checkTransfer(trace.slice(0, at + 1), seat, 'enter')
  checkTransfer(trace.slice(at), seat, 'leave')
})

it('阅览室进出使用椅侧通道，屈膝只在座面前方发生', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ name: '阅览室', use: 'library' })
  const building = makeBuilding(place, () => 0)

  openSection(building, true)
  assert(building.section)

  const person = building.section.visitors.find((g) => g.floor === 1)!

  const trace = Array.from({ length: 1601 }, (_, i) => {
    const p = positionOccupant(person, building, i / 50, 10)

    return {
      ...p,
      h: -person.group.rotation.y,
      bend: (building.base - person.group.position.y) / 0.39,
    }
  })

  checkTransfer(trace.slice(0, 500), person.seat, 'enter')
  checkTransfer(trace.slice(500), person.seat, 'leave')
})

it.each([
  ['教室', { name: '第二教学楼' }, 11.9, 12.9, 'leave'],
  ['宿舍', { name: '宿舍', use: 'dormitory' }, 6, 8, 'enter'],
] as const)(
  '%s 的日程沿椅前站位衔接步行',
  async (_, properties, from, to, direction) => {
    const { makeBuilding, openSection } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const { place } = visitFixture(properties)
    const building = makeBuilding(place, () => 0)

    openSection(building, true)
    assert(building.section)

    const person = building.section.visitors.find(
      (g) => g.bed || (g.classWalk && !g.studySeat),
    )!

    const trace = []

    for (let civil = from; civil <= to; civil += 1 / 750) {
      const p = positionOccupant(person, building, 0, civil)

      trace.push({
        ...p,
        h: -person.group.rotation.y,
        bend: (building.base + person.seat[3] - person.group.position.y) / 0.39,
      })
    }

    checkTransfer(trace, person.seat, direction)
  },
)

it('半坐时膝盖前弯，两脚仍接触地面，重新走动后恢复迈步', async () => {
  const { Box3, Vector3 } = await import('three')

  const { buildCampusActor, limbPose } =
    await import('@/components/cqupt-campus/models/actor-model')

  const model = buildCampusActor('student', 0)
  const pose = limbPose(model)

  model.position.y = -0.39 * 0.5
  pose(0, false, 0.5)
  model.updateMatrixWorld(true)

  const feet = new Box3()
  const vertices = new Vector3()

  model.traverseVisible((mesh) => {
    if (!mesh.userData.fill) return

    assert(mesh instanceof Mesh)

    const points = mesh.geometry.attributes.position

    for (let i = 0; i < points.count; i++) {
      vertices.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld)
      feet.expandByPoint(vertices)
    }
  })

  expect(feet.min.y).toBeCloseTo(0, 2)
  expect(model.getObjectByName('sitLegs')!.visible).toBe(false)
  expect(model.getObjectByName('legL')!.visible).toBe(false)
  pose(1, true, 0)
  expect(model.getObjectByName('legL')!.rotation.z).toBeGreaterThan(0.3)
})

it('访客转身站定时肩宽范围内避开餐桌和椅背', async () => {
  const { Raycaster, Vector3 } = await import('three')

  const { visitTable } =
    await import('@/components/cqupt-campus/world/buildings/visit-room')

  const { visitor: student } = visitFixture()
  const table = visitTable(student.visit, 0)
  const meshes: Object3D[] = []
  const ray = new Raycaster()
  const down = new Vector3(0, -1, 0)

  table.updateMatrixWorld(true)
  table.traverse((mesh) => {
    if (mesh.userData.fill) meshes.push(mesh)
  })
  for (let frame = 0; frame < 1900; frame++) {
    const p = student.pose(frame / 40)

    if (!p.indoor || p.bend || p.seated) continue

    for (const side of [-0.2, 0, 0.2]) {
      const x = p.x - Math.sin(p.h) * side
      const y = p.y + Math.cos(p.h) * side

      ray.set(new Vector3(x, 1.55, y), down)

      expect(ray.intersectObjects(meshes, false)[0]?.point.y ?? 0).toBeLessThan(
        0.5,
      )
    }
  }
})

it('报告厅听众从阶梯过道进入座椅前方，转向讲台后落座', async () => {
  const { forumParticipants } =
    await import('@/components/cqupt-campus/sim/activities/forum-session')

  const a = 0.3
  const r = 5
  const front = -7
  const x = r * Math.sin(a)
  const y = front + 2 + r * Math.cos(a)

  const [, listener] = forumParticipants(
    [{ x, y, a, r, row: 1 }],
    (u, v) => [u, v],
    0,
    front,
  )

  const seat: [number, number, number] = [x, y, -Math.PI / 2 - a]

  const trace = Array.from({ length: 651 }, (_, i) =>
    listener.play(0, 10 - (650 - i) / 750),
  )

  checkTransfer(trace, seat, 'enter')
})

it.each([
  ['阶梯教室', 'class'],
  ['研讨教室', 'group-classroom'],
  ['计算机房', 'media-lab'],
  ['画室', 'drawing-studio'],
  ['办公桌', 'office'],
  ['宿舍书桌', 'dorm'],
])('%s 的椅前留出转身空间', async (_, kind) => {
  const { roomInterior } =
    await import('@/components/cqupt-campus/world/buildings/room-interior')

  const { Raycaster, Vector3 } = await import('three')
  const { place } = visitFixture()

  const classroom = [
    'class',
    'group-classroom',
    'media-lab',
    'drawing-studio',
  ].includes(kind)

  const room = roomInterior(
    { place, base: 0, levels: 1, roof: place.height },
    classroom ? 'class' : kind,
    undefined,
    classroom && kind !== 'class' ? kind : undefined,
  )

  const seats = room.classrooms[0]?.seats ?? room.seats
  const meshes: Object3D[] = []
  const ray = new Raycaster()

  room.furniture.updateMatrixWorld(true)
  room.furniture.traverse((mesh) => {
    if (mesh.userData.fill) meshes.push(mesh)
  })
  expect(seats.length).toBeGreaterThan(0)
  for (const [sx, sy, h, z] of seats) {
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4
      const x = sx + 0.28 * Math.cos(h) + 0.19 * Math.cos(angle)
      const y = sy + 0.28 * Math.sin(h) + 0.19 * Math.sin(angle)

      ray.set(new Vector3(x, z + 1.24, y), new Vector3(0, -1, 0))
      ray.far = 0.7
      expect(
        ray
          .intersectObjects(meshes, false)
          .map((hit) => hit.object.parent!.name),
      ).toEqual([])
    }
  }
})

it('渲染帧在相邻物理采样之间连续屈膝', async () => {
  const { motionFrames } =
    await import('@/components/cqupt-campus/sim/activities/motion-frames')

  const frames = motionFrames((t) => [
    { x: 0, y: 0, h: 0, speed: 0, bend: t * 2 },
  ])

  frames.at(0)
  expect(frames.at(0.075)[0].bend).toBeCloseTo(0.05)
})

it('坐稳后大腿落在长凳面上，两只鞋底与地板齐平', async () => {
  const { Raycaster, Vector3 } = await import('three')

  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ name: '校园服务中心' })
  const building = makeBuilding(place, () => 0)

  openSection(building, true)
  assert(building.section)

  const person = building.section.visitors.find((g) => g.floor === 1)!
  const pose = positionOccupant(person, building, 12, 10)

  building.group.updateMatrixWorld(true)

  const bench = person.layer.getObjectByName('benches')!

  const ray = new Raycaster(
    new Vector3(pose.x, building.base + 1.25, pose.y),
    new Vector3(0, -1, 0),
  )

  const top = ray.intersectObjects(
    bench.children.filter((g) => g.userData.fill),
  )[0].point.y

  const legs = person.group.getObjectByName('sitLegs')!
  const vertex = new Vector3()

  let sole = Infinity,
    thigh = Infinity

  expect(legs.visible).toBe(true)
  legs.traverseVisible((mesh) => {
    if (!mesh.userData.fill) return

    assert(mesh instanceof Mesh)

    const points = mesh.geometry.attributes.position

    for (let i = 0; i < points.count; i++) {
      vertex.fromBufferAttribute(points, i)

      const hip = vertex.x < 0.15

      vertex.applyMatrix4(mesh.matrixWorld)
      sole = Math.min(sole, vertex.y)
      if (hip) thigh = Math.min(thigh, vertex.y)
    }
  })
  expect(sole).toBeCloseTo(building.base, 3)
  expect(thigh).toBeCloseTo(top, 3)
})

it('长凳上的访客离开凳端，在过道中转身，再走回椅前', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ name: '校园公共空间' })
  const building = makeBuilding(place, () => 0)

  openSection(building, true)
  assert(building.section)

  const guest = building.section.visitors[0]
  const [x, y, h] = guest.seat
  let furthest = 0
  let previous

  for (let i = 0; i < 450; i++) {
    const p = positionOccupant(guest, building, 25 + i / 50, 10)
    const side = (p.y - y) * Math.cos(h) - (p.x - x) * Math.sin(h)

    furthest = Math.max(furthest, Math.abs(side))

    const rotation = guest.group.quaternion

    if (previous) expect(rotation.angleTo(previous)).toBeLessThan(0.2)

    previous = rotation.clone()
  }

  expect(furthest).toBeGreaterThan(1.1)
})

it.each(['老图书馆', '中心食堂'])(
  '%s 用与教室相同的实际时长屈膝落座',
  async (name) => {
    const { makeBuilding, openSection } =
      await import('@/components/cqupt-campus/world/buildings/architecture')

    const { place } = visitFixture({ name })
    const b = makeBuilding(place, () => 0)

    openSection(b, true)
    assert(b.section)

    const person = b.section.visitors[0]
    let partial = 0

    for (
      let frame = 0;
      frame < (name === '中心食堂' ? 24 : 32) * 0.18 * 100;
      frame++
    ) {
      positionOccupant(person, b, frame / 100, 10)

      const drop = b.base - person.group.position.y

      if (drop > 0.0001 && drop < 0.79 - (person.seat[4] ?? 0.45) - 0.0001)
        partial++
    }

    expect(partial / 100).toBeCloseTo(0.65, 1)
  },
)

it('入场后随即沿椅侧进座，两秒左右便能开始阅览', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place } = visitFixture({ name: '老图书馆' })
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const reader = b.section.visitors.find(
    (p) => p.deskTask === 'turningPages' && !p.excursion,
  )!

  const at = positionOccupant(reader, b, 2.1, 10)

  expect(at.detail).toBe('turningPages')
  expect(Math.hypot(at.x - reader.seat[0], at.y - reader.seat[1])).toBeCloseTo(
    0,
  )
})
