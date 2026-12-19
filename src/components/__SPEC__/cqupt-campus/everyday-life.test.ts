// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { readCampusGeometry } from './read-campus-geometry'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { occupantTime } from '@/components/cqupt-campus/sim/activities/occupant-choices'
import { configure } from '@/pages/post/components/factory-yard/platform'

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

const { makeBuilding, openSection } =
  await import('@/components/cqupt-campus/world/buildings/architecture')

const campus = makeCampus(
  readCampusGeometry('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  readCampusGeometry('atlas'),
  'ridge',
)

function inside(name: string, seed = 'ridge') {
  const b = makeBuilding(
    { ...campus.buildings.find((p) => p.name === name)!, worldSeed: seed },
    campus.elevation,
  )

  openSection(b, true)

  const people = b.section!.visitors

  function at(v: (typeof people)[number], h: number) {
    return positionOccupant(v, b, occupantTime(v, b, 15 * h, h), h)
  }

  return { people, at, b }
}

it.each([
  ['数字图书馆', ['restingEyes', 'readingMessages', 'sippingWater']],
  [
    '宁静苑1舍',
    ['readingMessages', 'laptopGame', 'watchingVideo', 'takingNotes'],
  ],
  [
    '中心食堂',
    ['eatingMeal', 'usingSpoon', 'sippingWater', 'restingChopsticks'],
  ],
  ['实验楼A栋', ['restingEyes', 'sippingWater']],
  ['第五教学楼', ['checkingNotes', 'listeningInClass', 'takingNotes']],
] as const)('%s 的座位活动有个人节奏且受桌面物品约束', (name, wanted) => {
  const { people, at } = inside(name)
  const seen = new Set()

  for (let tick = 0; tick < 64; tick++) {
    const h =
      (name === '宁静苑1舍' ? 18 : name === '中心食堂' ? 11.4 : 8) + tick / 32

    for (const v of people) {
      const p = at(v, h)

      if (p.hidden || !p.detail) continue
      if (p.detail === 'laptopGame' || p.detail === 'watchingVideo')
        expect(v.deskTask).toBe('typingNotes')
      if (wanted.some((t) => t === p.detail)) expect(p.speed).toBe(0)

      seen.add(p.detail)
    }
  }

  expect([...seen]).toEqual(expect.arrayContaining([...wanted]))
})

it('有人睡前躺着看手机，放下手机后入睡，第二天不照搬同一名单', () => {
  const { people, at } = inside('宁静苑1舍')

  function night(day: number) {
    const active = new Set()

    for (const v of people.filter((v) => v.bed)) {
      for (let t = 0; t < 100; t++) {
        const p = at(v, 22 + day * 24 + t / 30)

        if (p.hidden || p.detail !== 'bedPhone') continue

        expect(v.group.rotation.z).toBeCloseTo(Math.PI / 2)
        expect(v.group.getObjectByName('phone')).toBeDefined()
        active.add(v)
        break
      }

      expect(at(v, 27 + day * 24).detail).not.toBe('bedPhone')
    }

    return [...active]
  }

  const today = night(0)

  expect(today.length).toBeGreaterThan(0)
  expect(today).not.toEqual(night(1))
})

it('食堂餐盘随就餐者出现，饭菜轮换，汤勺对应汤碗，打烊后收走', () => {
  const { people, at } = inside('中心食堂')
  const dishes = new Set()

  for (const v of people.filter(
    (p) => p.deskTask === 'eatingMeal' && !p.excursion,
  )) {
    for (let tick = 0; tick < 24; tick++) {
      const p = at(v, 11.9 + tick / 20)

      if (p.hidden || !['usingSpoon', 'eatingMeal'].includes(p.detail ?? ''))
        continue

      const dish = v.layer.children.find(
        (o) =>
          o.name.startsWith('meal-') &&
          o.visible &&
          Math.hypot(o.position.x - v.seat[0], o.position.z - v.seat[1]) < 0.8,
      )

      expect(dish?.visible).toBe(true)
      if (p.detail === 'usingSpoon') expect(dish?.name).toBe('meal-soup')

      dishes.add(dish!.name)
    }

    at(v, 23.8)
  }

  expect(dishes.size).toBeGreaterThanOrEqual(3)
})

it('进出教室时讲台到门口的路线也纳入学生的过道排程', () => {
  const { b, people, at } = inside('第九教学楼')

  for (const h of [7.5925, 13.8425, 18.2175]) {
    for (const teacher of b.section!.teachers) {
      const p = at(teacher, h)

      if (p.hidden) continue

      for (const v of people.filter((v) => v.lesson === teacher.lesson)) {
        const q = at(v, h)

        if (!q.hidden)
          expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.42)
      }
    }
  }
})

it('讲座中的提问得到报告人的回应，未入场的座位不会参与', () => {
  const { people, at } = inside('通信学院和逸夫楼')
  const listeners = people.filter((v) => v.name?.startsWith('听众 '))
  const host = people.find((v) => v.name === '报告人')!
  let sessions = 0

  for (const day of [0, 3, 4, 5, 6]) {
    for (let i = 0; i < 164; i++) {
      const h = 24 * day + 9 + i / 20
      const p = at(host, h)

      if (p.hidden || p.detail !== 'listeningQuestion') continue

      expect(
        listeners
          .map((v) => at(v, h))
          .filter(
            (q) =>
              !q.hidden &&
              (q.detail === 'audienceQuestion' || q.detail === 'raisingHand'),
          ),
      ).toHaveLength(1)
      sessions++
    }
  }

  expect(sessions).toBeGreaterThan(0)
})

it('午休回教室的师生即使来自洗手间和门外两处也会错开', () => {
  const { people, b, at } = inside('第九教学楼', 'summer')

  for (const teacher of b.section!.teachers.filter((v) => v.floor === 1)) {
    const p = at(teacher, 13.53)

    for (const v of people.filter((v) => v.lesson === teacher.lesson)) {
      const q = at(v, 13.53)

      if (!p.hidden && !q.hidden)
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.42)
    }
  }
})

it('从椅子站起和迈步时不会提前抬手做原地拉伸', () => {
  const { people, at, b } = inside('老图书馆')
  let checked = 0

  for (const v of people.filter((p) => !p.play && !p.excursion).slice(0, 15)) {
    for (let i = 0; i < 800; i++) {
      const p = at(v, 9 + i / 150)

      if (p.hidden || p.detail !== 'stretchingBySeat') continue

      expect(p.speed).toBe(0)
      expect(v.group.position.y).toBeCloseTo(b.base + v.seat[3], 2)
      checked++
    }
  }

  expect(checked).toBeGreaterThan(0)
})

it('餐盘归还后不再空手进餐，关门后回收台不保留顾客的托盘', () => {
  const { people, b } = inside('中心食堂')

  const v = people.find(
    (p) => p.moveTray && p.excursion && p.deskTask === 'eatingMeal',
  )!

  const rack = v.layer.getObjectByName('returning-tray')!
  const sampled = []

  for (let tick = 193; tick < 231; tick++) {
    const p = positionOccupant(v, b, tick / 10, 12)

    if (!p.hidden) sampled.push(p.detail)
  }

  expect(sampled.length).toBeGreaterThan(0)
  expect(sampled).not.toContain('eatingMeal')
  expect(sampled).not.toContain('restingChopsticks')
  positionOccupant(v, b, 23, 23.8)
  expect(rack.visible).toBe(false)
})

it('两口饭之间先放低餐具，手腕不会在切换咀嚼动作的一帧跳动', () => {
  const { people, b } = inside('中心食堂')
  const diners = people.filter((p) => p.meal)
  let samples = 0

  for (const v of diners.slice(0, 18)) {
    let previous = ''
    let wrist

    for (let i = 0; i < 260; i++) {
      const p = positionOccupant(v, b, 6 + i / 30, 12)

      if (p.hidden) continue

      const implement =
        v.group.getObjectByName('soup-spoon') ??
        v.group.getObjectByName('chopsticks')

      if (!implement) {
        previous = ''
        continue
      }

      v.group.updateWorldMatrix(true, true)

      const point = implement.position
        .clone()
        .setFromMatrixPosition(implement.matrixWorld)

      if (
        wrist &&
        ['eatingMeal', 'usingSpoon'].includes(previous) &&
        ['restingChopsticks', 'restingSpoon'].includes(p.detail ?? '')
      ) {
        expect(wrist.distanceTo(point)).toBeLessThan(0.09)
        samples++
      }

      wrist = point
      previous = p.detail ?? ''
    }
  }

  expect(samples).toBeGreaterThan(0)
})
