import type { TrafficPath } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { fieldFixture } from './model-fixture'
import { buildingFixture } from './visit-fixture'
import { actorLabels } from './traffic-fixture'
import { requiredFixture } from './required-fixture'
import { assert, expect, it } from 'vitest'
import {
  campusDay,
  makeTraffic,
} from '@/components/cqupt-campus/sim/simulation'
import { visitFixture } from './visit-fixture'

it('一天经过六分钟，暂停冻结人物，快进只拨动六小时', () => {
  const day = campusDay()

  expect(day.clock()).toBe('10:00')
  day.tick(15)
  expect(day.clock()).toBe('11:00')
  day.toggle()
  day.tick(20)
  day.skip()
  day.tick(0.6)
  expect(day.clock()).toBe('14:00')
  day.tick(0.6)
  expect(day.elapsed).toBe(15)
  expect(day.clock()).toBe('17:00')
  day.toggle()
  day.tick(360)
  expect(day.clock()).toBe('17:00')
})

it('校车到站停靠，乘客上车后与车一同移动，到终点下车', () => {
  const traffic = makeTraffic({
    roads: [
      {
        kind: 'road' as const,
        id: 'road',
        use: 'service',
        points: [
          [0, 0],
          [120, 0],
        ],
      },
    ],
    fields: [],
    buildings: [],
  })

  const bus = requiredFixture(traffic.find((a) => a.kind === 'shuttle'))
  const rider = requiredFixture(traffic.find((a) => a.kind === 'rider'))

  expect(bus.pose(0).activity).toBe('boarding')
  expect(rider.pose(0).activity).toBe('waiting')

  const trip = bus.pose(11)

  expect(trip.activity).toBe('driving')
  expect(rider.pose(11)).toMatchObject({
    x: trip.x,
    y: trip.y,
    activity: 'riding',
  })
  expect(bus.pose(30).activity).toBe('boarding')
  expect(rider.pose(30).activity).toBe('alighting')
})

it('暂停快进时宿舍亮窗跨午夜仍属同一晚，次日晚间换班', () => {
  const day = campusDay(true)

  day.toggle()

  const skip = () => {
    day.skip()
    day.tick(1)
  }

  skip()
  skip()
  expect(day.hour()).toBe(22)

  const first = day.nightIndex()

  skip()
  expect(day.hour()).toBe(4)
  expect(day.nightIndex()).toBe(first)
  for (let i = 0; i < 3; i++) skip()

  expect(day.hour()).toBe(22)
  expect(day.nightIndex()).toBe(first + 1)
})

it('路口的行人与校车相遇时有一方让行，车身不穿过行人', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const route = [
    {
      ...actorLabels,
      id: 'bus',
      kind: 'shuttle',
      pose: (t: number) => ({
        x: -9 + 2 * t,
        y: 0,
        h: 0,
        speed: 2,
        activity: 'driving',
      }),
    },
    {
      ...actorLabels,
      id: 'walker',
      kind: 'student',
      pose: (t: number) => ({
        x: 0,
        y: -4 + t,
        h: Math.PI / 2,
        speed: 1,
        activity: 'walking',
      }),
    },
  ]

  const sim = trafficController(route)
  let waited = false

  for (let i = 0; i <= 200; i++) {
    const [bus, walker] = sim.at(i / 10)

    expect(
      Math.abs(bus.x - walker.x) > 5.99 || Math.abs(bus.y - walker.y) > 1.54,
    ).toBe(true)
    waited ||= bus.activity === 'yielding' || walker.activity === 'yielding'
  }

  expect(waited).toBe(true)
  expect(sim.at(20)[0].x).toBeGreaterThan(8)
  expect(sim.at(20)[1].y).toBeGreaterThan(3)
})

it('乘客登车时把选中目标交给校车，到站后交回同一位乘客，手动改选可中止', async () => {
  const { shuttleSelection } =
    await import('@/components/cqupt-campus/sim/simulation')

  const s = shuttleSelection()

  const rider = {
    place: { id: 'rider-1', kind: 'rider' },
    pose: {} as { carrier?: string },
  }

  const bus = { place: { id: 'shuttle-1', kind: 'shuttle' } }
  const items = [bus, rider]

  s.select(rider)
  expect(s.update(items)).toBeNull()
  rider.pose.carrier = bus.place.id
  expect(s.update(items)).toBe(bus)
  expect(s.update(items)).toBeNull()
  delete rider.pose.carrier
  expect(s.update(items)).toBe(rider)
  rider.pose.carrier = bus.place.id
  expect(s.update(items)).toBe(bus)
  s.select(null)
  delete rider.pose.carrier
  expect(s.update(items)).toBeNull()
})

it('学生沿人行路进入示意教室，在室内入座，离开时沿原路回到室外', () => {
  const { place, visitor: student } = visitFixture()

  expect(student).toBeDefined()

  const states = Array.from({ length: 850 }, (_, i) => student.pose(i * 0.1))
  const entry = states.findIndex((p) => p.indoor === place.id)
  const sitting = states.findIndex((p) => p.activity === 'class')

  const leaving = states.findIndex(
    (p, i) => i > sitting && p.indoor && p.speed > 0,
  )

  expect(entry).toBeGreaterThan(0)
  expect(sitting).toBeGreaterThan(entry)
  expect(states[sitting]).toMatchObject({
    indoor: 'hall',
    seated: true,
    speed: 0,
    venue: '第二教学楼',
  })
  expect(states[sitting].x).toBeGreaterThan(44)
  expect(leaving).toBeGreaterThan(sitting)
  expect(states.slice(leaving).some((p) => !p.indoor && p.x < 44)).toBe(true)
  for (let i = 1; i < states.length; i++)
    expect(
      Math.hypot(states[i].x - states[i - 1].x, states[i].y - states[i - 1].y),
    ).toBeLessThan(0.22)
})

it('深夜食堂门口没有等待开门的学生，开放后学生从原路入场', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const { visitor: student } = visitFixture({ name: '测试餐厅', id: 'dining' })
  const sim = trafficController([student])

  for (let t = 0; t <= 38; t++)
    expect(sim.at(t, 2)[0]).toMatchObject({ hidden: true, speed: 0 })

  const states = []

  for (let t = 38.25; t <= 90; t += 0.25) states.push(sim.at(t, 12)[0])

  expect(states.some((p) => p.activity === 'walking' && !p.hidden)).toBe(true)
  expect(states.some((p) => p.indoor === 'dining' && p.seated)).toBe(true)
})

it('两名学生同时经过路口时留出肩宽，先行的人通过后另一人继续走', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const students = [
    {
      ...actorLabels,
      id: 'walker-x',
      kind: 'student',
      pose: (t: number) => ({
        x: t - 3,
        y: 0,
        h: 0,
        speed: 1,
        activity: 'walking',
      }),
    },
    {
      ...actorLabels,
      id: 'walker-y',
      kind: 'student',
      pose: (t: number) => ({
        x: 0,
        y: t - 3,
        h: Math.PI / 2,
        speed: 1,
        activity: 'walking',
      }),
    },
  ]

  const sim = trafficController(students)

  let near = Infinity,
    waited = false

  for (let i = 0; i <= 120; i++) {
    const [a, b] = sim.at(i / 10)

    near = Math.min(near, Math.hypot(a.x - b.x, a.y - b.y))
    waited ||= a.activity === 'yielding' || b.activity === 'yielding'
  }

  expect(near).toBeGreaterThan(0.6)
  expect(waited).toBe(true)
  expect(sim.at(12)[0].x).toBeGreaterThan(5)
  expect(sim.at(12)[1].y).toBeGreaterThan(5)
})

it('同一教学楼的课堂按校园钟上下课并在中午休息', async () => {
  const { venueActivity } =
    await import('@/components/cqupt-campus/data/venues')

  const hall = buildingFixture({ name: '第二教学楼', kind: 'building' })

  expect(venueActivity(hall, 1, 9.25).action).toBe('class')
  expect(venueActivity(hall, 1, 9.85).action).toBe('break')
  expect(venueActivity(hall, 1, 12.5).action).toBe('midday')
  expect(venueActivity(hall, 1, 14.2).action).toBe('class')
  expect(venueActivity(hall, 1, 23).open).toBe(false)
})

it('路口排队的两股车流在让行后都通过第二圈，三辆车不会互锁', async () => {
  const { roadCircuit } =
    await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

  const { CampusPath: Path } =
    await import('@/components/cqupt-campus/sim/traffic/campus-path')

  const { trafficController, bodiesMeet } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const vehicles = []

  for (const points of [
    [
      [-34, 0],
      [34, 0],
    ],
    [
      [0, -36],
      [0, 36],
    ],
  ] as const) {
    const path = roadCircuit(new Path(points))

    for (const start of [5, 24, 57]) {
      vehicles.push({
        ...actorLabels,
        id: 'car-' + vehicles.length,
        kind: 'car',
        pose(t: number) {
          const distance = (t * 4 + start) % path.length

          return {
            ...path.at(distance),
            distance,
            speed: 4,
            activity: 'driving',
          }
        },
      })
    }
  }

  const sim = trafficController(vehicles)
  const travelled = vehicles.map(() => 0)
  let prev = sim.at(0)

  for (let t = 0.25; t <= 140; t += 0.25) {
    const now = sim.at(t)

    for (const [i, p] of now.entries()) {
      travelled[i] += Math.hypot(p.x - prev[i].x, p.y - prev[i].y)
      for (let j = 0; j < i; j++)
        expect(bodiesMeet(p, [2.1, 0.95], now[j], [2.1, 0.95])).toBe(false)
    }

    prev = now
  }

  expect(Math.min(...travelled)).toBeGreaterThan(240)
})

it('跟随上课的学生时，铃响前留在原座，课间从座位起身走回门口', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const { visitor: student } = visitFixture()
  const sim = trafficController([student])
  let seat

  for (let t = 0; t <= 55; t += 0.25) {
    const [p] = sim.at(t, 9.25)

    if (p.seated) seat ??= [p.x, p.y]
    if (seat) expect([p.x, p.y, p.activity]).toEqual([...seat, 'class'])
  }

  assert.isDefined(seat)

  const [leaving] = sim.at(55.5, 9.85)

  expect(leaving).toMatchObject({ seated: false, activity: 'leave' })
  expect(Math.hypot(leaving.x - seat[0], leaving.y - seat[1])).toBeLessThan(1)
})

it('同一路口的两条对向直行车道可以同时通行，横向车辆等两车通过再进入', async () => {
  const { trafficController, bodiesMeet } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const journey = (
    id: string,
    kind: string,
    speed: number,
    distance: number,
    at: TrafficPath['at'],
  ) => {
    const path = {
      length: 120,
      junctions: [{ key: 'crossing', distance: 55 }],
      at,
    }

    return {
      ...actorLabels,
      id,
      kind,
      path,
      pose(t: number) {
        const s = distance + speed * t

        return { ...at(s), distance: s, speed, activity: 'driving' }
      },
    }
  }

  const actors = [
    journey('east', 'shuttle', 4, 41, (s) => ({ x: s - 55, y: 1.45, h: 0 })),
    journey('west', 'van', 2.5, 40, (s) => ({
      x: 55 - s,
      y: -1.45,
      h: Math.PI,
    })),
    journey('north', 'car', 4, 29, (s) => ({
      x: 0,
      y: s - 55,
      h: Math.PI / 2,
    })),
  ]

  const sim = trafficController(actors)
  let waited = false

  for (let i = 1; i <= 160; i++) {
    const [east, west, north] = sim.at(i / 10, 10)

    expect(east.waitingFor).toBeUndefined()
    expect(west.waitingFor).toBeUndefined()
    if (north.waitingFor) waited = true

    expect(bodiesMeet(north, [2.2, 1.02], east, [5.75, 1.38])).toBe(false)
    expect(bodiesMeet(north, [2.2, 1.02], west, [2.65, 1.12])).toBe(false)
    if (west.x + 2.65 > -7) expect(north.y + 2.2).toBeLessThanOrEqual(-15)
    // The van's tail needs another 2.65 m at 2.5 m/s to clear the crossing.
    if (i === 160) expect(north.y).toBeGreaterThan(0)
  }

  expect(waited).toBe(true)
})

it('行人已经走进车道时，较快的机动车留出车身距离等其通过', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = [
    {
      ...actorLabels,
      id: 'van',
      kind: 'van',
      pose: (t: number) => ({ x: -8 + 4 * t, y: 0, h: 0, speed: 4 }),
    },
    {
      ...actorLabels,
      id: 'walker',
      kind: 'student',
      pose: (t: number) => ({ x: 0, y: -1 + t, h: Math.PI / 2, speed: 1 }),
    },
  ]

  const sim = trafficController(actors)

  let firstStop = null,
    walkerWaits = 0

  for (let i = 1; i <= 100; i++) {
    const [car, walker] = sim.at(i / 10)

    if (car.waitingFor && firstStop === null) firstStop = car.x
    if (walker.waitingFor === 'van') walkerWaits++
  }

  expect(firstStop).not.toBeNull()
  expect(firstStop).toBeLessThan(-4)
  expect(walkerWaits).toBe(0)
  expect(sim.at(10)[1].y).toBeCloseTo(9)
})

it('画面在固定交通步之间连续移动，朝向跨越正负半圈时沿短弧插值', async () => {
  const { motionFrames } =
    await import('@/components/cqupt-campus/sim/activities/motion-frames')

  const motion = motionFrames((t) => [
    {
      x: t * 4,
      y: 0,
      h: t < 0.06 ? Math.PI - 0.04 : -Math.PI + 0.04,
      distance: t * 4,
      speed: 4,
    },
  ])

  const xs = []

  for (let t = 0; t < 0.22; t += 1 / 120) xs.push(motion.at(t, 10 + t / 15)[0])

  const samples = xs.slice(9)

  expect(samples.every((p, i) => i === 0 || p.x > samples[i - 1].x)).toBe(true)
  expect(samples.every((p) => Math.abs(p.h) > 3)).toBe(true)
})

it('暂停跳到凌晨时球场立即散场，白天球员从宿舍走回球场', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const field = fieldFixture({
    name: '球场',
    use: 'basketball',
    frame: [
      [0, 0],
      [30, 0],
      [30, 18],
      [0, 18],
    ],
  })

  const { place } = visitFixture({ name: '宿舍', use: 'dormitory' })
  const actors = makeTraffic({ roads: [], fields: [field], buildings: [place] })
  const sim = trafficController(actors)

  expect(sim.at(0, 10).some((p) => p.activity === 'dribbling')).toBe(true)
  expect(sim.at(0, 2).every((p) => p.hidden)).toBe(true)

  const morning = Array.from({ length: 65 }, (_, t) => sim.at(t / 2, 9))

  expect(
    morning.some((ps) =>
      ps.some((p) => p.activity === 'backToCourt' && p.speed > 0),
    ),
  ).toBe(true)
})

it('选中提示和详情共用地点或活动状态，未提供状态的车辆没有运动场标签', async () => {
  const { selectionStatus } =
    await import('@/components/cqupt-campus/sim/simulation')

  expect(selectionStatus({ id: 'sample', kind: 'monument' }, null, 'zh')).toBe(
    '校门',
  )
  expect(selectionStatus({ id: 'sample', kind: 'sport' }, null, 'en')).toBe(
    'Sports ground',
  )
  expect(
    selectionStatus({ id: 'building', kind: 'building' }, 'reading', 'zh'),
  ).toBe('阅读')
  expect(
    selectionStatus({ id: 'sample', kind: 'shuttle' }, 'boarding', 'zh'),
  ).toBe('停靠上下客')
  expect(
    selectionStatus({ id: 'sample', kind: 'student' }, 'walking', 'en'),
  ).toBe('Walking')
  expect(
    selectionStatus({ id: 'sample', kind: 'car' }, 'reverseWait', 'zh'),
  ).toBe('倒车让行中 · 停等')
  expect(
    selectionStatus({ id: 'sample', kind: 'car' }, 'reverseWait', 'en'),
  ).toBe('Stopped while reversing')
  expect(selectionStatus({ id: 'sample', kind: 'car' }, undefined, 'zh')).toBe(
    '',
  )
})
