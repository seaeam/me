// @vitest-environment jsdom
import assert from 'node:assert/strict'
import type { SectionOccupant } from '@/components/cqupt-campus/world/buildings/section-occupant'
import { Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { selectionStatus } from '@/components/cqupt-campus/sim/simulation'
import { visitFixture } from './visit-fixture'

configure({ colors: {}, locale: 'zh', present() {} })

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

it('课堂上先举手后回答，老师朝向回答者，课间和自习时停止问答', () => {
  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const room = b.section.visitors.filter((p) => p.floor === 1)
  const teachers = b.section.teachers.filter((p) => p.floor === 1)
  const raised = new Set()
  const answered = new Set()

  for (let m = 0; m < 45; m += 0.5) {
    const civil = 8 + m / 60

    const sample = (p: SectionOccupant, i: number) =>
      positionOccupant(p, b, m / 4 + 2 * i, civil)

    const poses = room.map(sample)
    const faculty = teachers.map(sample)

    for (const [i, pose] of poses.entries()) {
      if (pose.detail === 'raisingHand') {
        const arm = room[i].group.getObjectsByProperty('name', 'forearm')[1]
        const wrist = arm.localToWorld(new Vector3(0, -0.34, 0))
        const local = room[i].group.worldToLocal(wrist)

        if (local.y > 1.74) raised.add(i)
      }
      if (pose.detail !== 'answeringQuestion') continue

      expect(raised.has(i)).toBe(true)

      const facing = faculty.some((t, j) => {
        const h = Math.atan2(pose.y - t.y, pose.x - t.x)

        return (
          t.detail === 'hearingAnswer' &&
          Math.cos(h + teachers[j].group.rotation.y) > 0.98
        )
      })

      if (facing) answered.add(i)

      expect(
        selectionStatus(
          { id: 'guest', kind: 'student' },
          pose.activity,
          'zh',
          pose,
        ),
      ).toBe('回答提问')
    }
  }

  expect(answered.size).toBe(teachers.length)
  expect(answered.size).toBeGreaterThan(0)
  for (const civil of [8.81, 32.4]) {
    for (const person of [...room, ...teachers]) {
      const pose = positionOccupant(person, b, 4, civil)

      expect([
        'raisingHand',
        'answeringQuestion',
        'hearingAnswer',
      ]).not.toContain(pose.detail)
    }
  }
})

it('不同工作日的课堂有人喝水和整理书包，教师会板书和擦板，动作按日期重放', () => {
  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const pupils = b.section.visitors.filter((o) => o.floor === 1 && o.classWalk)
  const teachers = b.section.teachers.filter((o) => o.floor === 1)
  const observed = new Set()

  function sample(date: number) {
    const snapshot = []

    for (let minute = 0; minute < 100; minute++) {
      const civil = date * 24 + 8 + minute / 60

      for (const p of [...teachers, ...pupils]) {
        const pose = positionOccupant(p, b, minute / 4, civil)

        if (pose.hidden) continue

        observed.add(pose.detail)
        snapshot.push(pose.detail)

        const props: Record<string, string> = {
          drinkingWater: 'water-bottle',
          erasingBoard: 'board-eraser',
          writingBoard: 'chalk',
        }

        const prop = props[pose.detail ?? '']

        if (!prop) continue

        const visible: string[] = []

        p.group.traverseVisible((o) => visible.push(o.name))
        expect(visible).toContain(prop)
        if (prop === 'board-eraser')
          expect(Math.cos(p.group.rotation.y + p.seat[2])).toBeLessThan(-0.98)
      }
    }

    return snapshot
  }

  const original = sample(0)

  expect(sample(7)).not.toEqual(original)
  expect(sample(0)).toEqual(original)
  expect([...observed]).toEqual(
    expect.arrayContaining([
      'drinkingWater',
      'packingNotebook',
      'erasingBoard',
      'writingBoard',
    ]),
  )
})

it('午间自习有人从座位沿走廊去洗手间，进隔间后隐去，原路返回', () => {
  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const floor = b.section.floors[0]

  expect(floor.getObjectByName('washroom-basins')).toBeDefined()

  const students = b.section.visitors.filter((p) => p.floor === 1)

  const trips = new Map<
    SectionOccupant,
    ReturnType<typeof positionOccupant>[]
  >()

  for (let minute = 0; minute < 116; minute += 0.5) {
    const civil = 12 + minute / 60

    for (const student of students) {
      const pose = positionOccupant(student, b, minute / 4, civil)

      if (
        !['headingToWashroom', 'washroomBreak', 'backFromWashroom'].includes(
          pose.detail!,
        )
      )
        continue
      if (!trips.has(student)) trips.set(student, [])

      trips.get(student)!.push(pose)
    }
  }

  expect(trips.size).toBe(1)
  for (const [student, poses] of trips) {
    const away = poses.find((p) => p.detail === 'washroomBreak')!

    expect(away.hidden).toBe(true)
    expect(
      poses.some((p) => p.detail === 'backFromWashroom' && !p.hidden),
    ).toBe(true)
    expect(poses[0].route!.at(0)).toMatchObject({
      x: student.seat[0],
      y: student.seat[1],
    })
    expect(poses.at(-1)!.distance).toBeLessThan(0.2)

    const target = poses[0].route!.at(poses[0].route!.length)

    expect(away.x).toBeCloseTo(target.x)
    expect(away.y).toBeCloseTo(target.y)
  }
})

it('同一讲台的开场有时板书、有时先开讲，擦板也按每节课安排', () => {
  const { place } = visitFixture()
  const b = makeBuilding(place, () => 0)

  openSection(b, true)
  assert(b.section)

  const teacher = b.section.teachers.find(
    (o) => o.floor === 1 && o.lesson!.board,
  )!

  const starts = new Set(),
    breaks = new Set()

  for (const day of [0, 3, 4, 5, 6, 7, 10, 11]) {
    starts.add(positionOccupant(teacher, b, 0, day * 24 + 8.05).detail)
    breaks.add(positionOccupant(teacher, b, 0, day * 24 + 8.81).detail)
  }

  expect(starts.has('writingBoard')).toBe(true)
  expect(starts.has('explainingLesson') || starts.has('reviewingOutline')).toBe(
    true,
  )
  expect(breaks).toContain('erasingBoard')
  expect(breaks).toContain('reviewingOutline')
})
