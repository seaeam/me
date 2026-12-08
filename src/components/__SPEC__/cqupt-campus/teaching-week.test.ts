// @vitest-environment jsdom
import { requiredFixture } from './required-fixture'
import { buildingFixture } from './visit-fixture'
import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { expect, it } from 'vitest'
import { campusDay } from '@/components/cqupt-campus/sim/simulation'
import { admits } from '@/components/cqupt-campus/sim/attendance'
import { venueActivity } from '@/components/cqupt-campus/data/venues'
import { litWindows } from '@/components/cqupt-campus/world/campus-lighting'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { motionFrames } from '@/components/cqupt-campus/sim/activities/motion-frames'
import { visitFixture } from './visit-fixture'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { configure } from '@/pages/post/components/factory-yard/platform'

const hall = buildingFixture({
  name: '第九教学楼',
  id: 'hall',
  kind: 'building',
})

const library = buildingFixture({
  name: '数字图书馆',
  id: 'library',
  kind: 'building',
})

it('周五、周六、周日和周一的同一间教室共用周历，暂停快进也能换日', () => {
  const day = campusDay()

  day.toggle()

  const actions = []

  for (let d = 0; d < 8; d++) {
    actions.push(venueActivity(hall, 0, day.civilHours() + 0.5, 1).action)
    for (let shift = 0; shift < 4; shift++) {
      day.skip()
      day.tick(2)
    }
  }

  expect(actions).toEqual([
    'class',
    'selfStudy',
    'selfStudy',
    'class',
    'class',
    'class',
    'class',
    'class',
  ])
})

it('周末九教没有末节晚课，自习散场后熄灯，图书馆白天仍能入馆', () => {
  for (const d of [1, 2]) {
    const at = (h: number) => d * 24 + h

    expect(venueActivity(hall, 3, at(20), 1)).toMatchObject({
      open: true,
      action: 'selfStudy',
      period: null,
    })
    expect(venueActivity(hall, 0, at(21.4), 1).action).toBe('closing')
    expect(venueActivity(hall, 0, at(22), 1).open).toBe(false)
    expect(litWindows(hall, at(20), d, 100)).toBeGreaterThan(0)
    expect(litWindows(hall, at(20), d, 100)).toBeLessThan(
      litWindows(hall, 20, 0, 100),
    )
    expect(litWindows(hall, at(22), d, 100)).toBe(0)
    expect(admits({ kind: 'student', visit: { place: library } }, at(11))).toBe(
      true,
    )
  }
})

it('周末保留步行、自行车和校车服务，工作日换课时的集中出行到周一恢复', () => {
  function count(kind: string, h: number) {
    return Array.from({ length: 100 }, (_, i) => ({
      kind,
      service: { rank: (i + 0.5) / 100 },
    })).filter((a) => admits(a, h)).length
  }

  for (const d of [1, 2]) {
    expect(count('student', 24 * d + 10.2)).toBeGreaterThan(0)
    expect(count('student', 24 * d + 10.2)).toBeLessThan(
      count('student', 10.2) / 2,
    )
    expect(count('student', 24 * d + 10.2)).toEqual(
      count('student', 24 * d + 10.55),
    )
    expect(count('car', 24 * d + 10)).toBeLessThan(
      count('student', 24 * d + 10),
    )
    expect(count('cycle', 24 * d + 10)).toBeGreaterThan(0)
    expect(count('shuttle', 24 * d + 8)).toBe(100)
    expect(count('shuttle', 24 * d + 22)).toBe(0)
  }

  expect(count('student', 72 + 10.2)).toBe(count('student', 10.2))
})

it('同一时刻直接跳过一整天，正在上课的学生切换为自习', () => {
  const { visitor: student } = visitFixture()

  student.service.rank = 0.1

  const frames = motionFrames(trafficController([student]).at)
  let p

  for (let t = 0; t <= 44; t += 0.25) [p] = frames.at(t, 8.5)

  expect(p).toMatchObject({ seated: true, activity: 'class' })
  expect(frames.at(44, 32.5)[0]).toMatchObject({
    seated: true,
    activity: 'selfStudy',
  })
})

it('周末教学楼剖面保留自习的学生，周一恢复原来的整班座位', async () => {
  configure({ colors: {}, locale: 'zh', present() {} })

  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { place, visitor: student } = visitFixture(hall)
  const building = makeBuilding(place, () => 0, student.visit)

  openSection(building, true)

  const guests = building.section!.visitors.filter((p) => p.floor === 1)

  function occupants(civil: number, activity: string) {
    return guests.filter((person) => {
      const p = positionOccupant(person, building, 0, civil)

      expect(person.group.visible).toBe(!p.hidden)
      if (!p.hidden) expect(p.activity).toBe(activity)

      return !p.hidden
    })
  }

  const friday = occupants(10.5, 'class')
  const saturday = occupants(34.5, 'selfStudy')

  expect(saturday.length).toBeGreaterThan(0)
  expect(saturday.length).toBeLessThan(friday.length / 2)
  expect(occupants(58.5, 'selfStudy')).toEqual(saturday)
  expect(occupants(82.5, 'class')).toEqual(friday)
})

it('周末恢复已在座的访客时，动作跟随教室当前的自习安排', () => {
  const { visitor: student } = visitFixture()
  const normalPose = student.pose
  let seated: CampusPose | undefined

  for (let t = 0; t < 150; t += 0.25) {
    const p = normalPose(t)

    if (p.seated) {
      seated = p
      break
    }
  }

  expect(seated).toBeDefined()
  student.pose = () => requiredFixture(seated)
  student.service.rank = 0.1

  const sim = trafficController([student])

  expect(sim.at(0, 28)[0].hidden).toBe(true)
  expect(sim.at(0, 34)[0]).toMatchObject({
    seated: true,
    activity: 'selfStudy',
  })
})
