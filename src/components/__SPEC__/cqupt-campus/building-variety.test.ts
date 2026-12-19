// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { it, expect } from 'vitest'
import { readCampusGeometry } from './read-campus-geometry'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
  'spring',
)

function building(name: string) {
  const place = campus.buildings.find((b) => b.name?.startsWith(name))!
  const b = makeBuilding(place, campus.elevation)

  openSection(b, true)

  return b
}

it.each([
  '实验楼A栋',
  '实验楼B栋',
  '实验楼C栋',
  '信科大楼',
  '先进制造工程学院实验中心',
  '校医院',
  '综合服务中心',
  '重邮宾馆',
  '住宅楼',
])('%s 有不同用途的楼层和相应活动', (name) => {
  const section = building(name).section!

  const parts = section.floors.map((f) =>
    f
      .getObjectByName('inside')!
      .children.map((c) => c.name)
      .sort()
      .join(),
  )

  expect(new Set(parts).size).toBeGreaterThanOrEqual(3)
  expect(
    new Set(section.visitors.map((v) => v.deskTask).filter(Boolean)).size,
  ).toBeGreaterThanOrEqual(2)
})
it('住宅和宿舍的窗不会只有固定七分之一可以亮灯', () => {
  const b = building('宁静苑3舍')
  const residence = b.residence!
  const rooms = residence.rooms!.flat()

  expect(rooms.filter((r) => r.panes.length).length).toBeGreaterThan(
    rooms.length * 0.5,
  )
})

it('上下铺共用一把梯子时错峰上下床', () => {
  const b = building('明理苑2舍')
  const occupants = b.section!.visitors.filter((v) => v.bed)
  const first = occupants[0]

  const bunk = occupants.find(
    (v) =>
      v !== first &&
      v.bed!.foot.slice(0, 2).join() === first.bed!.foot.slice(0, 2).join(),
  )!

  for (const start of [5, 22]) {
    for (let tick = 0; tick < 120; tick++) {
      const t = start + tick / 40
      const poses = [first, bunk].map((v) => v.routine!(t % 24, 0, 0))

      if (!poses[0] || !poses[1]) continue

      const [a, c] = poses

      expect(
        Math.hypot(a.x - c.x, a.y - c.y, (a.z ?? 0) - (c.z ?? 0)),
      ).toBeGreaterThan(0.42)
    }
  }
})

it('午饭时教师离开讲台，午后上课前沿原路回来', async () => {
  const { positionOccupant } =
    await import('@/components/cqupt-campus/world/buildings/indoor-occupants')

  const b = building('第五教学楼')
  const teacher = b.section!.teachers.find((v) => v.instructor)!
  const at = (h: number) => positionOccupant(teacher, b, h * 15, h)

  expect(at(11.99).activity).toBe('leave')
  expect(at(12.85).hidden).toBe(true)
  expect(at(13.94).activity).toBe('enter')
  expect(at(14.04).activity).toBe('teaching')
})

it.each(['重邮宾馆', '明理苑2舍', '自动化学院', '马克思主义学院', '宁静苑9舍'])(
  '%s 的首层入口保留通路，即使没有室外来访者',
  async (name) => {
    const { byDoor } =
      await import('@/components/cqupt-campus/world/buildings/visit-room')

    const b = building(name)
    const seats = b.section!.visitors.filter((p) => p.floor === 1 && !p.play)

    expect(seats.length).toBeGreaterThan(0)
    expect(seats.every((p) => !byDoor(b.entrance!, p.seat[0], p.seat[1]))).toBe(
      true,
    )
  },
)

it.each(['宁静苑1舍', '明志苑2舍', '知行苑5舍'])(
  '%s 每层有公共卫浴，书桌同时配有电脑和纸笔',
  (name) => {
    const b = building(name)

    for (const [i, floor] of b.section!.floors.entries()) {
      expect(floor.getObjectByName('shared-washroom')).toBeDefined()
      expect(floor.getObjectByName('student-laptops')).toBeDefined()

      const tasks = b
        .section!.visitors.filter((p) => p.floor === i + 1 && p.bed)
        .map((p) => p.deskTask)

      expect(tasks).toEqual(
        expect.arrayContaining(['typingNotes', 'takingNotes']),
      )
    }
  },
)

it.each(['知行苑5舍', '宁静苑1舍', '明志苑2舍'])(
  '%s 室友按同一间的窗安排熄灯，上下铺和过道错开通行',
  (name) => {
    const b = building(name)

    for (const room of b.residence!.rooms![0]) {
      const roommates = b.section!.visitors.filter(
        (v) =>
          v.floor === 1 &&
          v.bed &&
          Math.hypot(v.seat[0] - room.center[0], v.seat[1] - room.center[1]) <
            2.9,
      )

      for (const v of roommates)
        expect(b.residence!.atDesk([v.seat[0], v.seat[1]], 1)?.bedtime).toBe(
          room.near?.bedtime,
        )

      for (let tick = 0; tick < 105; tick++) {
        const poses = roommates.flatMap(
          (v) => v.routine!(22 + tick / 40, 0, 0) ?? [],
        )

        for (const [i, p] of poses.entries())
          for (const q of poses.slice(i + 1))
            expect(
              Math.hypot(p.x - q.x, p.y - q.y, (p.z ?? 0) - (q.z ?? 0)),
            ).toBeGreaterThan(0.42)
      }
    }
  },
)
