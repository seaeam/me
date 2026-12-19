// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import { type Object3D, Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { admits } from '@/components/cqupt-campus/sim/attendance'
import { venueActivity } from '@/components/cqupt-campus/data/venues'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { simulationDate } from '@/components/cqupt-campus/sim/teaching-day'

configure({
  colors: {},
  locale: 'zh',
  present() {},
  textureCanvas: () => ({
    getContext: () => ({
      measureText: () => ({ width: 10 }),
      fillText() {},
      clearRect() {},
    }),
  }),
})

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
)

const hall = campus.buildings.find((p) => p.name === '第五教学楼')!

const morning = (month: number, day: number) =>
  (Date.UTC(2027, month - 1, day) - simulationDate) / 3600000 + 10.5

it('元旦和调休周日分别采用假日自习与工作日排课', () => {
  expect(venueActivity(hall, 0, morning(1, 1), 1).action).toBe('selfStudy')
  expect(venueActivity(hall, 0, morning(1, 31), 1).action).toBe('class')
})

it('同一时段的普通步行人数随工作日、周末、节日逐级减少', () => {
  const walkers = Array.from({ length: 100 }, (_, i) => ({
    kind: 'student',
    service: { rank: i / 100 },
  }))

  const count = (h: number) => walkers.filter((p) => admits(p, h)).length

  expect(count(10.5)).toBeGreaterThan(count(34.5))
  expect(count(34.5)).toBeGreaterThan(count(morning(1, 1)))
  expect(count(morning(1, 1))).toBeGreaterThan(0)
})

it('教学楼按多间教室安排同层学生，每人使用自己的座位', () => {
  const b = makeBuilding(hall, campus.elevation)

  openSection(b, true)
  assert(b.section)

  const people = b.section.visitors.filter((s) => s.floor === 1)
  const present = people.filter((s) => !positionOccupant(s, b, 0, 10.5).hidden)

  expect(present.length).toBeGreaterThan(24)
  expect(new Set(present.map((s) => s.seat)).size).toBe(present.length)
  expect(present.every((s) => b.section!.seats.includes(s.seat))).toBe(true)
})

it('图书馆按阅览座位配置读者，节日仍有读者，闭馆后清空', () => {
  const place = campus.buildings.find((p) => /图书馆/.test(p.name!))!
  const b = makeBuilding(place, campus.elevation)

  openSection(b, true)
  assert(b.section)

  const readers = b.section.visitors.filter((s) => s.floor === 1)

  const count = (h: number) =>
    readers.filter((s) => !positionOccupant(s, b, 12, h).hidden).length

  expect(count(10.5)).toBeGreaterThan(12)
  expect(count(morning(1, 1))).toBeGreaterThan(0)
  expect(count(morning(1, 1))).toBeLessThan(count(10.5))
  expect(count(22)).toBe(0)
})

it('在暂停时切换日期类型，保留时刻并同步日历和课表', async () => {
  const { campusDay } = await import('@/components/cqupt-campus/sim/simulation')
  const day = campusDay()

  day.tick(7.5)
  day.toggle()
  expect(day.cycleDay).toBeTypeOf('function')
  for (const civil of [34.5, morning(1, 1), 10.5]) {
    day.cycleDay()
    expect(day.civilHours()).toBeCloseTo(civil)
    expect(day.clock()).toBe('10:30')
    expect(day.paused).toBe(true)
  }
})

it('留校住户分批回寝，晚饭高峰前后食堂人数逐步变化', async () => {
  const { indoorAttendance } =
    await import('@/components/cqupt-campus/data/campus-population')

  const count = (kind: string, hour: number) =>
    Array.from({ length: 48 }, (_, i) => (i + 0.5) / 48).filter((rank) =>
      indoorAttendance(kind, rank, 'workday', hour),
    ).length

  expect(count('dorm', 18)).toBeGreaterThan(count('dorm', 16))
  expect(count('dorm', 21)).toBeGreaterThan(count('dorm', 18))
  expect(count('lunch', 17.25)).toBeGreaterThan(count('lunch', 16))
  expect(count('lunch', 18)).toBeGreaterThan(count('lunch', 17.25))
})

it('每间有课的教室有一名面向学生、站在讲台上的教师，课间和周末停止授课', () => {
  const b = makeBuilding(hall, campus.elevation)

  openSection(b, true)
  assert(b.section)

  const teachers = (b.section.teachers ?? []).filter((t) => t.floor === 1)

  expect(teachers.length).toBeGreaterThanOrEqual(4)

  const room = b.section.floors[0].getObjectByName('inside')!

  room.updateWorldMatrix(true, true)

  const meshes: Object3D[] = []

  room.traverse((o) => {
    if (o.userData.fill) meshes.push(o)
  })
  for (const teacher of teachers) {
    const state = positionOccupant(teacher, b, 1, 10.5)

    expect(state).toMatchObject({ activity: 'teaching', hidden: false })

    const ray = new Raycaster(
      new Vector3(state.x, b.base + 2, state.y),
      new Vector3(0, -1, 0),
    )

    const support = ray.intersectObjects(meshes, false)[0]

    expect(teacher.group.position.y).toBeCloseTo(support?.point.y ?? b.base)

    const pupils = b.section.visitors.filter((p) => p.floor === 1)

    const ahead = pupils.filter(({ seat: [x, y, h] }) => {
      const [dx, dy] = [x - state.x, y - state.y]

      return Math.hypot(dx, dy) < 9 && dx * Math.cos(h) + dy * Math.sin(h) < 0
    })

    expect(ahead.length).toBeGreaterThan(2)
    expect(positionOccupant(teacher, b, 1, 12.98).hidden).toBe(true)
    expect(positionOccupant(teacher, b, 1, 10)).toMatchObject({
      activity: 'lessonPrep',
      hidden: false,
    })

    const bell = 20 + 40 / 60
    const first = positionOccupant(teacher, b, 0, bell + 0.02)
    const next = positionOccupant(teacher, b, 1, bell + 0.1)

    expect(first).toMatchObject({ activity: 'leave', hidden: false })
    expect(Math.hypot(next.x - first.x, next.y - first.y)).toBeGreaterThan(0.5)
    for (const civil of [23, 34.5, morning(1, 1)])
      expect(positionOccupant(teacher, b, 1, civil).hidden).toBe(true)
  }
})

it('两个工作日同一时刻由不同的路人出发，回到原日可重现', () => {
  const walkers = Array.from({ length: 100 }, (_, i) => ({
    kind: 'student',
    id: 'weekday-walker-' + i,
    service: { rank: (i + 0.5) / 100 },
  }))

  const present = (day: number) =>
    walkers.filter((p) => admits(p, day * 24 + 10.5)).map((p) => p.id)

  const first = present(0)

  expect(present(7)).not.toEqual(first)
  expect(present(0)).toEqual(first)
})
