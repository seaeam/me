import type { Footprint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { actorLabels, travellerFixture, tripFixture } from './traffic-fixture'
import { expect, it } from 'vitest'
import { bodiesMeet } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { walkingSpace } from '@/components/cqupt-campus/sim/traffic/walking-space'

it('同时恢复的离站乘客在各自步道错开落脚，随后都能继续走', () => {
  const bus = travellerFixture({
    actor: { id: 'coach', kind: 'shuttle' },
    clock: 0,
    pose: { hidden: true },
  })

  const route = {
    length: 42,
    at: (distance: number) => ({ x: distance, y: 0, h: 0 }),
  }

  const pose = () => ({
    ...route.at(12),
    route,
    distance: 12,
    activity: 'fromShuttle',
    speed: 1.3,
  })

  const people = [1, 2, 3].map((id) =>
    travellerFixture({
      actor: {
        ...actorLabels,
        id: String(id),
        kind: 'rider',
        vehicleId: 'coach',
        shuttleTrip: tripFixture(),
        pose,
      },
      pose: pose(),
    }),
  )

  const space = walkingSpace(people, [], new Map([['coach', bus]]), bodiesMeet)

  space.board(0, true, 10)

  const first = people.map((t) => t.pose.x)

  for (let i = 0; i < people.length; i++) {
    expect(people[i].pose.hidden).toBeFalsy()
    for (let j = 0; j < i; j++)
      expect(Math.abs(first[i] - first[j])).toBeGreaterThan(0.62)
  }

  for (let i = 0; i < 30; i++) space.board(0.15, false, 10)

  for (const [i, t] of people.entries())
    expect(t.pose.x - first[i]).toBeGreaterThan(3)
})

it.each([
  [4, 1, true],
  [1, 2, false],
])(
  '返场学生以 %s 米每秒的来车与 %s 米每秒的步速比较过街优先权',
  (drive, walk, wait) => {
    const path = {
      length: 30,
      at: (d: number) => ({ x: 0, y: d - walk * 2.5, h: Math.PI / 2 }),
    }

    const runner = travellerFixture({ actor: { id: 'runner', kind: 'runner' } })

    const car = travellerFixture({
      actor: {
        ...actorLabels,
        id: 'car',
        kind: 'car',
        pose: (t: number) => ({
          x: drive * (t - 2.5),
          y: 0,
          h: 0,
          speed: drive,
        }),
      },
      clock: 0,
      size: [2.2, 1.02],
    })

    car.pose = car.actor.pose(0)

    const space = walkingSpace([runner], [car], new Map(), bodiesMeet)

    const pose = {
      ...path.at(0),
      walkingHome: true,
      route: path,
      distance: 0,
      speed: walk,
    }

    space.place(0, pose)
    expect(
      space.canWalk(0, { ...pose, ...path.at(0.05), distance: 0.05 }),
    ).toBe(!wait)
    expect(Boolean(space.crossing(car, car.actor.pose(0.05)))).toBe(!wait)
  },
)

it('已经到达楼前的人保留当前位置，旧行程不会占用未来交叉口', async () => {
  const { yieldsAtCrossing } =
    await import('@/components/cqupt-campus/sim/traffic/crossing-priority')

  const vehicle = travellerFixture({
    actor: {
      ...actorLabels,
      id: 'car',
      kind: 'car',
      pose: (t: number) => ({ x: -4 + 1.5 * t, y: 0, h: 0, speed: 1.5 }),
    },
    clock: 0,
    size: [2.2, 1.02],
  })

  vehicle.pose = vehicle.actor.pose(0)

  const walker = travellerFixture({
    actor: {
      ...actorLabels,
      id: 'student',
      kind: 'student',
      pose: (t: number) => ({ x: 0, y: -3 + 2 * t, h: Math.PI / 2, speed: 2 }),
    },
    offDuty: true,
    clock: 0,
    size: [0.31, 0.31],
    offset: [0, 0],
    pose: { x: 0, y: -3, h: Math.PI / 2, speed: 0, activity: 'arrived' },
  })

  expect(yieldsAtCrossing(walker, vehicle, bodiesMeet)).toBe(false)
  expect(yieldsAtCrossing(vehicle, walker, bodiesMeet)).toBe(false)
})

it('站台和离场人群只向近邻做身体相交检查，重新排队后按实际占位的先后让行', () => {
  const travellers = Array.from({ length: 82 }, (_, i) =>
    travellerFixture({
      actor: { id: 'sports-' + i, kind: 'runner' },
    }),
  )

  let comparisons = 0

  const meet: typeof bodiesMeet = (...args) => {
    comparisons++

    return bodiesMeet(...args)
  }

  const space = walkingSpace(travellers, [], new Map(), meet)
  const at = (x: number) => ({ x, y: -0.2, h: 0, speed: 0, walkingHome: true })

  for (let i = 0; i < 80; i++) space.place(i, at(100 + i * 10))

  space.place(80, at(-0.12))
  space.place(81, at(0.12))

  const walker = travellerFixture({
    actor: { id: 'ordinary' },
    size: [0.31, 0.31],
  })

  expect(space.blocks(walker, at(0.05))!.actor.id).toBe('sports-80')
  expect(comparisons).toBeLessThan(4)
  space.place(80, { ...at(-0.12), hidden: true })
  space.place(80, at(-0.12))
  expect(space.blocks(walker, at(0.05))!.actor.id).toBe('sports-81')
  space.place(81, at(95))
  expect(space.blocks(walker, at(0.05))!.actor.id).toBe('sports-80')
})

it('宽度超过步行网格的占地仍能看见远边已经站住的行人', () => {
  const rider = travellerFixture({ actor: { id: 'walker', kind: 'runner' } })
  const p = { x: 25, y: 1, h: 0, speed: 0, walkingHome: true }
  const space = walkingSpace([rider], [], new Map(), bodiesMeet)

  space.place(0, p)

  const truck = travellerFixture({ actor: { id: 'special' }, size: [26, 1] })

  expect(space.blocks(truck, { x: 0, y: 1, h: 0 })!.actor.id).toBe('walker')
})

it('行人与车的预测走廊没有交集时，两方都无需逐姿态比较车身', async () => {
  const { yieldsAtCrossing } =
    await import('@/components/cqupt-campus/sim/traffic/crossing-priority')

  function moving(
    id: string,
    kind: string,
    y: number,
    speed: number,
    size: Footprint,
  ) {
    const pose = (t: number) => ({ x: speed * t, y, h: 0, speed })

    return travellerFixture({
      actor: { ...actorLabels, id, kind, pose },
      clock: 0,
      pose: pose(0),
      offset: [0, 0],
      size,
    })
  }

  const car = moving('c', 'car', 0, 4, [2.2, 1.02])
  const walker = moving('s', 'student', 7, 1.2, [0.31, 0.31])
  let contacts = 0

  function touch(...args: Parameters<typeof bodiesMeet>) {
    contacts++

    return bodiesMeet(...args)
  }

  expect(yieldsAtCrossing(car, walker, touch)).toBe(false)
  expect(yieldsAtCrossing(walker, car, touch)).toBe(false)
  expect(contacts).toBe(0)
})

it('赴站与离站乘客提前错身，都继续走自己的步道', () => {
  const bus = travellerFixture({
    actor: { id: 'coach', kind: 'shuttle' },
    clock: 0,
    pose: { hidden: true },
  })

  const people = [1, -1].map((direction, i) => {
    const route = {
      length: 20,
      at: (d: number) => ({
        x: direction * (d - 5),
        y: 0,
        h: direction > 0 ? 0 : Math.PI,
      }),
    }

    const pose = () => ({
      ...route.at(1),
      route,
      distance: 1,
      speed: 1.3,
      activity: i ? 'toShuttle' : 'fromShuttle',
    })

    return travellerFixture({
      actor: {
        ...actorLabels,
        id: 'rider-' + i,
        kind: 'rider',
        vehicleId: 'coach',
        shuttleTrip: tripFixture(),
        pose,
      },
      pose: pose(),
    })
  })

  const space = walkingSpace(people, [], new Map([['coach', bus]]), bodiesMeet)

  space.board(0, true, 10)

  let early = false

  for (let tick = 1; tick <= 180; tick++) {
    space.board(0.05, false, 10)

    const [a, b] = people.map((p) => p.pose)

    if (b.x - a.x > 2 && Math.max(Math.abs(a.y), Math.abs(b.y)) > 0.1)
      early = true

    expect(bodiesMeet(a, [0.31, 0.31], b, [0.31, 0.31])).toBe(false)
  }

  expect(early).toBe(true)
  expect(people[0].pose.x).toBeGreaterThan(5)
  expect(people[1].pose.x).toBeLessThan(-5)
})
