import type { TrafficPath } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import type { CampusRoad } from '@/components/cqupt-campus/kernel/model-types'
import { fieldFixture } from './model-fixture'
import { buildingFixture } from './visit-fixture'
import { actorLabels } from './traffic-fixture'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { assert, expect, it } from 'vitest'
import {
  campusDay,
  makeTraffic,
} from '@/components/cqupt-campus/sim/simulation'
import { roadsideGround, visitFixture } from './visit-fixture'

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

it('同一座图书馆的借阅会依次经过入场、阅读与离场', async () => {
  const { venueActivity } =
    await import('@/components/cqupt-campus/data/venues')

  const library = { name: '数字图书馆' }

  expect(venueActivity(library, 0, 10).action).toBe('enter')
  expect(venueActivity(library, 8, 10).action).toBe('reading')
  expect(venueActivity(library, 27, 10).action).toBe('leave')
  expect(venueActivity(library, 32, 10).completed).toBe(1)
  expect(venueActivity(library, 32, 3).open).toBe(false)
})

it('通勤自行车经过沿途站点，驶出校界后才结束行程', () => {
  const roads: CampusRoad[] = Array.from({ length: 6 }, (_, i) => ({
    kind: 'road' as const,
    id: 'road',
    use: 'service',
    points: [
      [0, i * 10],
      [100, i * 10],
    ],
  }))

  const actors = makeTraffic({
    roads,
    buildings: [],
    fields: [],
    boundary: [
      [0, -5],
      [100, -5],
      [100, 60],
      [0, 60],
      [0, -5],
    ],
  })

  const cycle = requiredFixture(actors.find((a) => a.kind === 'cycle'))
  const poses = Array.from({ length: 120 }, (_, i) => cycle.pose(i))

  expect(poses.some((p) => p.hidden)).toBe(true)
  expect(poses.some((p) => p.inbound && !p.hidden)).toBe(true)
  for (const p of poses.filter((p) => !p.hidden)) {
    expect(p.nextStopNumber).toBeNull()
    expect(p.speed).toBeGreaterThan(0)
    expect(p.activity).toBe('cycling')
  }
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

it('阵雨渐强渐弱，暂停时雨势和雨线一同停止', () => {
  const day = campusDay()
  const sample = () => day.weather().rain

  expect(sample()).toBe(0)
  day.tick(102)
  expect(sample()).toBeGreaterThan(0)
  expect(sample()).toBeLessThan(1)
  day.toggle()

  const rain = sample()

  day.tick(12)
  expect(sample()).toBe(rain)
  day.toggle()
  day.tick(12)
  expect(sample()).toBe(1)
  day.tick(90)
  expect(sample()).toBe(0)
})

it('半场篮球可以选到球，传球后换人持球，投篮时球离地', () => {
  const items = makeTraffic({
    roads: [],
    buildings: [],
    fields: [
      fieldFixture({
        use: 'basketball',
        name: '球场',
        frame: [
          [0, 0],
          [30, 0],
          [30, 18],
          [0, 18],
        ],
      }),
    ],
  })

  const ball = requiredFixture(items.find((a) => a.kind === 'ball'))

  expect(ball).toBeDefined()
  expect(ball.pose(1).carrier).toBe('player-1')
  expect(ball.pose(4).carrier).toBe('player-2')
  expect(ball.pose(9).activity).toBe('shooting')
  expect(ball.pose(9).altitude).toBeGreaterThan(2.5)
  expect(ball.pose(12).score).toBe(2)
})

it('地图与道路轮廓交叠时，在墙前留出整辆校车的长度', () => {
  const wall = buildingFixture({
    name: '',
    center: [60, 0],
    box: { minX: 50, maxX: 70, minY: -12, maxY: 12 },
    rings: [
      [
        [50, -12],
        [70, -12],
        [70, 12],
        [50, 12],
        [50, -12],
      ],
    ],
  })

  const actors = makeTraffic({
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
    buildings: [wall],
  })

  const bus = requiredFixture(actors.find((a) => a.kind === 'shuttle'))

  expect(bus).toBeDefined()
  for (let t = 0; t < 60; t += 0.25) {
    const { x, y } = bus.pose(t)

    expect(Math.abs(x - 60) > 15.5 || Math.abs(y) > 13.3).toBe(true)
  }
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

it.each([
  ['宁静苑4舍', 'dormitory', 'dorm'],
  ['文峰图书馆', 'library', 'reading'],
])('%s 的访客穿过同一门洞入座再走回室外', (name, use, activity) => {
  const { visitor: student } = visitFixture({ name, use })

  expect(student).toBeDefined()

  const poses = Array.from({ length: 180 }, (_, t) => student.pose(t * 0.5))
  const seated = poses.findIndex((p) => p.seated && p.activity === activity)

  expect(seated).toBeGreaterThan(0)
  expect(poses.slice(seated).some((p) => p.returning && !p.indoor)).toBe(true)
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

it('斜向相遇的行人在相交位置之前让行，双方都能离开路口', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const pedestrians = [
    [7.05, -8.81, 0.02],
    [12.54, -6.65, 3.75],
  ].map(([x, y, h], i) => ({
    ...actorLabels,
    id: 'walker-' + i,
    kind: 'student',
    pose: (t: number) => ({
      x: x + 1.52 * t * Math.cos(h),
      y: y + 1.52 * t * Math.sin(h),
      h,
      speed: 1.52,
      activity: 'walking',
    }),
  }))

  const sim = trafficController(pedestrians)

  for (let i = 0; i < 80; i++) sim.at(i * 0.1)

  const [a, b] = sim.at(9)

  expect(a.x).toBeGreaterThan(16)
  expect(b.x).toBeLessThan(5)
})

it('迎面走在同一直线的两人可以侧身错开，再回到自己的行进路线', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const walkers = [0, 1].map((i) => ({
    ...actorLabels,
    id: 'w' + i,
    kind: 'student',
    pose: (t: number) => ({
      x: (i ? 1 : -1) * (3 - t),
      y: 0,
      h: i ? Math.PI : 0,
      speed: 1,
      activity: 'walking',
    }),
  }))

  const sim = trafficController(walkers)
  let distance = Infinity

  for (let i = 0; i <= 160; i++) {
    const [a, b] = sim.at(i * 0.1)

    distance = Math.min(distance, Math.hypot(a.x - b.x, a.y - b.y))
  }

  const [a, b] = sim.at(16)

  expect(distance).toBeGreaterThan(0.6)
  expect(a.x).toBeGreaterThan(7)
  expect(b.x).toBeLessThan(-7)
  expect(Math.abs(a.y) + Math.abs(b.y)).toBeLessThan(0.05)
})

it('长路段的人车按长度分布，两股车流会车时留有车宽', () => {
  const roads: CampusRoad[] = Array.from({ length: 8 }, (_, i) => ({
    kind: 'road' as const,
    id: 'road',
    use: 'service',
    points: [
      [0, i * 35],
      [420, i * 35],
    ],
  }))

  const fields = roads.flatMap(({ points: [start, end] }, i) =>
    [6, -6].flatMap((offset) =>
      [start[0] + 10, end[0] - 10].map((x) =>
        roadsideGround(
          '场地 ' + [i, offset, x].join('/'),
          x,
          start[1] + offset,
        ),
      ),
    ),
  )

  const actors = makeTraffic({ roads, fields, buildings: [] })
  const onLastStreet = actors.filter((a) => Math.abs(a.pose(0).y - 245) < 8)

  expect(
    onLastStreet.filter((a) => a.kind === 'student').length,
  ).toBeGreaterThanOrEqual(6)

  const cars = onLastStreet.filter((a) => a.kind === 'car')

  expect(cars.length).toBeGreaterThanOrEqual(5)
  expect(cars.every((a) => !a.path!.closed)).toBe(true)

  const lanes = cars.map((a) => a.pose(0)).filter((p) => p.x > 5 && p.x < 415)
  const forward = requiredFixture(lanes.find((p) => Math.cos(p.h) > 0.98))
  const back = requiredFixture(lanes.find((p) => Math.cos(p.h) < -0.98))

  expect(forward).toBeDefined()
  expect(back).toBeDefined()
  expect(Math.abs(forward.y - back.y)).toBeGreaterThan(1.9)
})

it('抵达停靠点的一帧也要让行，不能借由速度变零挤进车身', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const car = {
    ...actorLabels,
    id: 'car',
    kind: 'car',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0 }),
  }

  const student = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    pose: (t: number) => ({
      x: 0,
      y: t < 1 ? 2 : 0.9,
      h: 0,
      speed: t < 1 ? 1 : 0,
    }),
  }

  const [, walker] = trafficController([car, student]).at(2)

  expect(walker.y).toBe(2)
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

it('阵雨前运动员离开球场，持球人带走篮球，雨中走到宿舍再停下', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const field = fieldFixture({
    id: 'play',
    name: '篮球场',
    use: 'basketball',
    center: [0, 0],
    frame: [
      [-15, -9],
      [15, -9],
      [15, 9],
      [-15, 9],
    ],
  })

  const dorm = buildingFixture({
    id: 'home',
    kind: 'building',
    use: 'dormitory',
    name: '宿舍',
    center: [45, 0],
    box: { minX: 40, maxX: 50, minY: -12, maxY: 12 },
    rings: [
      [
        [40, -12],
        [50, -12],
        [50, 12],
        [40, 12],
        [40, -12],
      ],
    ],
  })

  const actors = makeTraffic({ roads: [], fields: [field], buildings: [dorm] })
  const sim = trafficController(actors)
  const ball = actors.findIndex((a) => a.kind === 'ball')
  const i = actors.findIndex((a) => a.kind === 'player')

  let previous,
    left = false,
    arrived = false,
    held = false,
    returned = false

  for (let t = 0; t <= 260; t += 0.5) {
    const poses = sim.at(t, 15),
      p = poses[i],
      b = poses[ball]

    if (t < 98 && p.activity === 'homebound') left = true
    if (p.activity === 'sheltering') {
      arrived = true
      expect(p.x).toBeGreaterThan(36)
    }
    if (b.activity === 'carryingBall') {
      const carrier = poses[actors.findIndex((a) => a.id === b.carrier)]

      expect(Math.hypot(b.x - carrier.x, b.y - carrier.y)).toBeLessThan(0.7)
      held = true
    }
    if (arrived && t > 160 && ['offball', 'dribbling'].includes(p.activity!))
      returned = true
    if (previous && !previous.hidden && !p.hidden)
      expect(Math.hypot(p.x - previous.x, p.y - previous.y)).toBeLessThan(2)

    previous = p
  }

  expect([left, held, arrived, returned]).toEqual([true, true, true, true])
})

it('候车位置已有人时乘客站在同侧空位，车门前留出肩宽', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const bus = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 20, y: 0, h: 0, speed: 0 }),
  }

  const rider = {
    ...actorLabels,
    id: 'passenger',
    kind: 'rider',
    vehicleId: 'bus',
    pose: () => ({ x: 20, y: 3, h: 0, speed: 0, activity: 'waiting' }),
  }

  const walker = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    pose: () => ({ x: 20, y: 3, h: 0, speed: 0 }),
  }

  const sim = trafficController([bus, rider, walker])
  const [, r, s] = sim.at(1)

  expect(r.hidden).toBeFalsy()
  expect(r.y).toBe(3)
  expect(Math.hypot(r.x - s.x, r.y - s.y)).toBeGreaterThan(0.65)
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

it('晚间教学楼进入自习时段，进楼的学生能坐下自习再离开', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const { venueActivity } =
    await import('@/components/cqupt-campus/data/venues')

  const { place, visitor: student } = visitFixture()

  expect(venueActivity(place, 0, 19.4).action).toBe('selfStudy')

  const sim = trafficController([student])
  const poses = Array.from({ length: 500 }, (_, i) => sim.at(i / 10, 19.4)[0])
  const seat = poses.findIndex((p) => p.seated)

  expect(seat).toBeGreaterThan(0)
  for (const p of poses.slice(seat, seat + 40))
    expect(p).toMatchObject({ activity: 'selfStudy', seated: true })

  expect(poses.slice(seat + 40).some((p) => p.activity === 'leave')).toBe(true)
})

it('普通车沿相连道路穿过校园，从不同边界进出，离场后有空档', () => {
  const roads: CampusRoad[] = [
    {
      kind: 'road' as const,
      id: 'road',
      use: 'residential',
      points: [
        [-105, 0],
        [0, 0],
      ],
    },
    {
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [0, 0],
        [0, 75],
        [105, 75],
      ],
    },
    {
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [0, 0],
        [18, -23],
      ],
    },
  ]

  const boundary: Coordinate[] = [
    [-105, -55],
    [105, -55],
    [105, 100],
    [-105, 100],
    [-105, -55],
  ]

  const cars = makeTraffic({
    roads,
    boundary,
    fields: [],
    buildings: [],
  }).filter((a) => a.kind === 'car')

  expect(cars.length).toBeGreaterThan(0)
  for (const car of cars) {
    const start = car.path!.at(0),
      end = car.path!.at(car.path!.length)

    expect(Math.abs(start.x - end.x)).toBeGreaterThan(200)
    expect(Math.abs(start.y - end.y)).toBeGreaterThan(70)
    expect(
      Array.from({ length: 160 }, (_, i) => car.pose(i)).some((p) => p.hidden),
    ).toBe(true)
  }
})

it('道路转弯内外侧，行人和过境车辆的里程等于实际走过的距离', async () => {
  const { CampusPath: Path } =
    await import('@/components/cqupt-campus/sim/traffic/campus-path')

  const { studentWalk } =
    await import('@/components/cqupt-campus/sim/traffic/visits')

  const { campusDrives } =
    await import('@/components/cqupt-campus/sim/traffic/road-network')

  const road: Coordinate[] = [
    [0, 0],
    [55, 0],
    [55, 60],
  ]

  const centre = new Path(road, 1.2)
  const walks = [-3.35, 3.35].map((w) => studentWalk(centre, w))

  const { paths } = campusDrives(
    [{ kind: 'road' as const, id: 'road', use: 'service', points: road }],
    [],
  )

  expect(paths).toHaveLength(2)
  for (const p of [...walks, ...paths]) {
    let last = p.at(0)

    for (let d = 0.1; d < p.length; d += 0.1) {
      const cur = p.at(d),
        dx = cur.x - last.x,
        dy = cur.y - last.y

      const metres = Math.hypot(dx, dy)

      expect(metres).toBeLessThanOrEqual(0.10001)
      expect(metres).toBeGreaterThan(0.092)
      expect(dx * Math.cos(cur.h) + dy * Math.sin(cur.h)).toBeGreaterThan(0.088)
      last = cur
    }
  }
})

it('转弯后的会车预约按本车道里程落在交叉路口', async () => {
  const { campusDrives } =
    await import('@/components/cqupt-campus/sim/traffic/road-network')

  const roads: CampusRoad[] = [
    {
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [0, 0],
        [55, 0],
        [55, 45],
        [55, 85],
      ],
    },
    {
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [55, 45],
        [85, 45],
      ],
    },
  ]

  const { paths } = campusDrives(roads, [])

  const through = paths.filter((p) => {
    const a = p.at(0),
      b = p.at(p.length)

    return Math.abs(a.x - b.x) > 50 && Math.abs(a.y - b.y) > 80
  })

  expect(through).toHaveLength(2)
  for (const lane of through) {
    const gate = requiredFixture(lane.junctions.find((g) => g.key === '55,45'))
    const p = lane.at(gate.distance)

    expect(p.y).toBeCloseTo(45, 4)
    expect(Math.abs(p.x - 55)).toBeCloseTo(1.45, 4)
  }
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

it('只用已通行的人行道路段测量边线，端点也能正常起步', async () => {
  const { studentWalk } =
    await import('@/components/cqupt-campus/sim/traffic/visits')

  const street = {
    length: 30,
    at(x: number) {
      if (x < 0 || x > 30) throw new RangeError('outside the mapped section')

      return { x, y: 0, h: 0 }
    },
  }

  const walk = studentWalk(street, 3.35)

  expect(walk.length).toBeCloseTo(30)
  expect(walk.at(0)).toMatchObject({ x: 0, y: 3.35 })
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

it('凌晨室外人车稀少，上下课换场比课中有更多学生步行', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const roads: CampusRoad[] = Array.from({ length: 10 }, (_, i) => ({
    kind: 'road' as const,
    id: 'road',
    use: 'service',
    points: [
      [0, 40 * i],
      [210, 40 * i],
    ],
  }))

  const fields = roads.flatMap(({ points: [start, end] }, i) =>
    [6, -6].flatMap((offset) =>
      [start[0] + 10, end[0] - 10].map((x) =>
        roadsideGround(
          '场地 ' + [i, offset, x].join('/'),
          x,
          start[1] + offset,
        ),
      ),
    ),
  )

  const actors = makeTraffic({ roads, fields, buildings: [] })

  const at = (hour: number) => {
    const s = trafficController(actors).at(0, hour)

    const count = (k: string) =>
      actors.filter((a, i) => a.kind === k && !s[i].hidden).length

    return {
      people: count('student'),
      cars: count('car') + count('shuttle') + count('van'),
    }
  }

  const rush = at(9.85),
    quiet = at(9.4),
    night = at(2)

  expect(rush.people).toBeGreaterThan(quiet.people * 1.45)
  expect(night.people).toBeLessThanOrEqual(3)
  expect(night.cars).toBeLessThanOrEqual(1)
  expect(rush.people).toBeGreaterThan(rush.cars)
  expect(quiet.people).toBeGreaterThan(quiet.cars)
})

it('同速同向且留有安全距离时，后车不为前车已经腾出的路面停车', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const fleet = [0, 11].map((x, i) => ({
    ...actorLabels,
    kind: 'car',
    id: 'car' + i,
    pose: (t: number) => ({ x: x + 4 * t, y: 0, h: 0, speed: 4 }),
  }))

  const sim = trafficController(fleet)

  for (let t = 0.2; t <= 5; t += 0.2) expect(sim.at(t)[0].speed).toBe(4)
})

it('校园末班车在当日运行结束后驶离，凌晨三点路上行人多于车辆', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const geo = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    geo('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    geo('atlas'),
  )

  const actors = makeTraffic(campus)
  const sim = trafficController(actors)
  const morning = sim.at(0)

  for (const kind of ['shuttle', 'van', 'cycle', 'car'])
    expect(
      actors.some((a, i) => a.kind === kind && !morning[i].hidden),
      kind,
    ).toBe(true)

  // The controller advances through all 1,700 physics ticks internally.
  // Only the morning and 03:00 snapshots are needed for this comparison.
  const poses = sim.at(17 * 15)

  const outdoors = actors.filter((_, i) => !poses[i].hidden && !poses[i].indoor)

  expect(outdoors.filter((a) => a.kind === 'shuttle')).toHaveLength(0)
  expect(outdoors.filter((a) => a.kind === 'cycle')).toHaveLength(0)
  expect(outdoors.filter((a) => a.kind === 'student').length).toBeGreaterThan(
    outdoors.filter((a) => ['car', 'shuttle', 'cycle', 'van'].includes(a.kind))
      .length,
  )
}, 60000)

it('完整跑过黄昏和夜晚，长路上的学生随后确实抵达目的地', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic({
    roads: [
      {
        kind: 'road' as const,
        id: 'road',
        use: 'footway',
        points: [
          [0, 0],
          [800, 0],
        ],
      },
    ],
    fields: [roadsideGround('西球场', 5, 8), roadsideGround('东球场', 795, 8)],
    buildings: [],
  })

  expect(actors.length).toBeGreaterThan(0)

  const sim = trafficController(actors)

  for (let t = 0; t <= 120; t++) sim.at(t, (18 + t / 15) % 24)

  expect(sim.at(120, 2).filter((p) => !p.hidden)).toHaveLength(0)
})

it('停靠线路的全程里程与屏幕车身逐帧同步', async () => {
  const { motionFrames } =
    await import('@/components/cqupt-campus/sim/activities/motion-frames')

  const motion = motionFrames((t) => [
    {
      x: 30 + 4 * t,
      y: 0,
      h: 0,
      speed: 4,
      distance: 4 * t,
      roadAlong: 30 + 4 * t,
    },
  ])

  motion.at(0)

  const [pose] = motion.at(0.075)

  expect(pose.x).toBeCloseTo(30.1)
  expect(pose.roadAlong).toBeCloseTo(pose.x)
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

it('校车对向经过小汽车时各占自己的车道，停靠后引导线换到下一段', () => {
  const roads: CampusRoad[] = [
    {
      kind: 'road' as const,
      id: 'road',
      use: 'residential',
      points: [
        [-120, 0],
        [0, 0],
        [120, 0],
      ],
    },
  ]

  const boundary: Coordinate[] = [
    [-120, -35],
    [120, -35],
    [120, 35],
    [-120, 35],
    [-120, -35],
  ]

  const actors = makeTraffic({ roads, boundary, fields: [], buildings: [] })

  const bus = requiredFixture(actors.find((a) => a.kind === 'shuttle')),
    trips = []

  for (let t = 0; t < 230; t += 0.5) {
    const p = bus.pose(t)

    if (!p.hidden && p.speed > 0 && Math.abs(p.x) < 95) trips.push(p)
  }

  const east = requiredFixture(trips.find((p) => Math.cos(p.h) > 0.95)),
    west = requiredFixture(trips.find((p) => Math.cos(p.h) < -0.95))

  expect(Math.abs(east.y - west.y)).toBeGreaterThan(2.6)
  expect(new Set(trips.map((p) => p.route)).size).toBeGreaterThan(2)
})

it('初始化同车道的校车和自行车时保留两者实际车身的间距', async () => {
  const { trafficController, bodiesMeet } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const make = (kind: string, speed: number) => ({
    ...actorLabels,
    kind,
    id: kind,
    pose: (t: number) => ({ x: t * speed, y: 0, h: 0, speed }),
  })

  const sim = trafficController([make('shuttle', 5.5), make('cycle', 3.8)])
  const [bus, bike] = sim.at(0)

  expect(bodiesMeet(bus, [5.75, 1.38], bike, [0.96, 0.35])).toBe(false)
  expect(sim.at(5).every((p) => p.x > 1)).toBe(true)
})

it('晚间食堂结束营业后熄灯关门，同时段的图书馆仍可阅读', async () => {
  const { venueActivity } =
    await import('@/components/cqupt-campus/data/venues')

  const { litWindows } =
    await import('@/components/cqupt-campus/world/campus-lighting')

  const dining = buildingFixture({
      kind: 'building',
      id: 'food',
      name: '滨湖餐厅',
    }),
    library = buildingFixture({
      kind: 'building',
      id: 'lib',
      name: '数字图书馆',
    })

  expect(venueActivity(dining, 12, 21.25).open).toBe(false)
  expect(litWindows(dining, 21.25, 0, 30)).toBe(0)
  expect(venueActivity(library, 12, 21.25).action).toBe('reading')
  expect(litWindows(library, 21.25, 0, 30)).toBeGreaterThan(0)
})

it.each([
  ['滨湖餐厅', 21],
  ['老图书馆', 22],
  ['第二教学楼', 21.5],
])(
  '%s 即将关门时，入座的学生先起身，经门口走回街上才结束行程',
  async (name, closing) => {
    const { trafficController } =
      await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

    const { visitor: student } = visitFixture({ name })
    const sim = trafficController([student])

    const arrival = requiredFixture(
      Array.from({ length: 800 }, (_, i) => i / 10).find(
        (t) => student.pose(t).seated,
      ),
    )

    const start = closing - 0.25 - (arrival + 0.75) / 15

    const poses = Array.from(
      { length: Math.ceil((arrival + 55) * 10) },
      (_, i) => sim.at(i / 10, start + i / 150)[0],
    )

    const seated = poses.findIndex((p) => p.seated && !p.hidden)

    expect(seated).toBeGreaterThan(0)

    const leaving = poses.findIndex(
      (p, i) => i > seated && p.indoor && p.activity === 'leave' && !p.hidden,
    )

    expect(leaving).toBeGreaterThan(seated)
    expect(start + leaving / 150).toBeLessThan(closing)

    const outside = poses.findIndex(
      (p, i) => i > leaving && !p.indoor && !p.hidden,
    )

    const arrived = poses.findIndex(
      (p, i) => i > outside && p.activity === 'arrived' && !p.hidden,
    )

    expect(outside).toBeGreaterThan(leaving)
    expect(arrived).toBeGreaterThan(outside)
    expect(poses[arrived].distance).toBeCloseTo(0)

    const finished = poses.findIndex((p, i) => i > arrived && p.hidden)

    expect(finished).toBeGreaterThan(arrived)
    for (let i = seated + 1; i <= finished; i++)
      expect(
        Math.hypot(poses[i].x - poses[i - 1].x, poses[i].y - poses[i - 1].y),
      ).toBeLessThan(0.21)
  },
)

it('闭馆前的楼宇提示告知清场，隔夜住房保留住户且不再接待日间来访', async () => {
  const { venueActivity, acceptsVisits } =
    await import('@/components/cqupt-campus/data/venues')

  const library = buildingFixture({ kind: 'building', name: '老图书馆' })

  expect(venueActivity(library, 0, 21.85)).toMatchObject({
    open: true,
    action: 'closing',
  })
  expect(acceptsVisits(21.85, library)).toBe(false)
  expect(venueActivity(library, 0, 22)).toMatchObject({
    open: false,
    action: 'closed',
  })
  for (const name of ['宁静苑4舍', '住宅楼', '重邮宾馆']) {
    const place = buildingFixture({ kind: 'building', name })

    expect(venueActivity(place, 0, 2)).toMatchObject({
      open: true,
      action: 'sleeping',
    })
    expect(acceptsVisits(2, place)).toBe(false)
  }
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

it('只有教工住宅的球场也在凌晨休场，早上恢复比赛', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const field = fieldFixture({
    name: '篮球场',
    use: 'basketball',
    frame: [
      [0, 0],
      [30, 0],
      [30, 18],
      [0, 18],
    ],
  })

  const { place } = visitFixture({ name: '茶花园25栋', use: 'apartments' })
  const actors = makeTraffic({ roads: [], fields: [field], buildings: [place] })
  const sim = trafficController(actors)

  expect(sim.at(0, 2).every((p) => p.hidden && !p.route)).toBe(true)
  sim.at(0, 10)
  expect(sim.at(1, 10).every((p) => !p.hidden)).toBe(true)
})

it('校车进第一站前、停靠期间和出校园时分别预告本站、下站和无站', async () => {
  const { throughService } =
    await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

  const path = { length: 100, at: (x: number) => ({ x, y: 0, h: 0 }) },
    trip = throughService(path, path, 1, 5)

  expect([trip(10), trip(25), trip(90)].map((p) => p.nextStopNumber)).toEqual([
    1,
    2,
    null,
  ])
})

it('配送车在同一趟车程的两处停靠点依次装车和交货', () => {
  const roads: CampusRoad[] = [
    {
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [-120, 0],
        [0, 0],
        [120, 0],
      ],
    },
    {
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [0, 0],
        [0, 90],
      ],
    },
  ]

  const boundary: Coordinate[] = [
    [-120, -35],
    [120, -35],
    [120, 90],
    [-120, 90],
    [-120, -35],
  ]

  const van = requiredFixture(
    makeTraffic({ roads, boundary, fields: [], buildings: [] }).find(
      (a) => a.kind === 'van',
    ),
  )

  const actions = new Set()

  for (let t = 0; t <= 120; t += 0.5) {
    const p = van.pose(t)

    if (!p.inbound && p.waiting) actions.add(p.activity)
  }

  expect([...actions]).toEqual(['loading', 'delivering'])
})

it('班车发车前为往返线路分别选站，停稳后整车都在路口之外', async () => {
  const { throughService } =
    await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

  const lane = (crossings: number[]) => ({
    length: 200,
    at: (d: number) => ({ x: d, y: 0, h: 0 }),
    junctions: crossings.map((distance) => ({
      key: String(distance),
      distance,
    })),
  })

  const outbound = lane([45, 50, 130, 136]),
    inbound = lane([42, 134, 137])

  const trip = throughService(outbound, inbound, 2, 5)
  const served = new Set()

  for (let t = 0; t < 260; t += 0.25) {
    const p = trip(t)

    if (!p.waiting) continue

    served.add([p.inbound, p.atStopNumber].join('/'))
    for (const j of p.road!.junctions!)
      expect(Math.abs(p.roadAlong! - j.distance)).toBeGreaterThanOrEqual(12)
  }

  expect(served.size).toBe(4)
})

it.each(['shuttle', 'van'])(
  '%s 到收班时间时完成中途停靠，沿最后一段车道驶出校界',
  async (kind) => {
    const { throughService } =
      await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

    const { trafficController } =
      await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

    const lane = { length: 80, at: (x: number) => ({ x, y: 0, h: 0 }) }
    const service = throughService(lane, lane, 4, 7)

    const actor = {
      ...actorLabels,
      id: 'service',
      kind,
      path: lane,
      service: { rank: 0.01 },
      pose: service,
    }

    const sim = trafficController([actor])
    const start = kind === 'shuttle' ? 21.5 : 22.5
    let previous

    for (let i = 0; i < 400; i++) {
      const t = i * 0.1
      const [p] = sim.at(t, (start + t / 15) % 24)

      if (p.hidden) {
        assert.isDefined(previous)
        expect(previous.terminal).toBe(true)
        expect(previous.x).toBeGreaterThan(lane.length - 0.5)

        return
      }

      previous = p
    }

    throw new Error('Expected the last trip to leave the map')
  },
)

it('站点遇急弯时移到附近直道，车头和车尾都沿着本车道停放', async () => {
  const { throughService } =
    await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

  const { CampusPath: Path } =
    await import('@/components/cqupt-campus/sim/traffic/campus-path')

  const lane = new Path(
    [
      [0, 0],
      [22, 0],
      [22, 80],
    ],
    4,
  )

  const trip = throughService(lane, lane, 1, 5)
  const p = trip(0)
  const stop = lane.at(p.nextStopAlong!)

  for (const offset of [-6, 6]) {
    const end = lane.at(p.nextStopAlong! + offset)

    expect(
      Math.hypot(
        stop.x + offset * Math.cos(stop.h) - end.x,
        stop.y + offset * Math.sin(stop.h) - end.y,
      ),
    ).toBeLessThan(0.2)
  }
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

it.each([
  ['shuttle', 'boarding', 0.1, 'zh', '重邮信科楼 · 正在开门'],
  ['shuttle', 'boarding', 3, 'en', 'Xinke Tower · Boarding and alighting'],
  ['shuttle', 'boarding', 6.8, 'zh', '重邮信科楼 · 正在关门'],
  ['van', 'loading', 4, 'zh', '装卸点 1 · 装车'],
  ['van', 'delivering', 3, 'en', 'Loading bay 1 · Unloading'],
])(
  '%s 停靠时标明当前站点与实际作业阶段 %s %s %s',
  async (kind, activity, atStop, lang, expected) => {
    const { selectionStatus } =
      await import('@/components/cqupt-campus/sim/simulation')

    const pose = {
      atStopNumber: 1,
      atStation:
        kind === 'shuttle'
          ? {
              id: 1,
              center: [0, 0],
              name: '重邮信科楼',
              english: 'Xinke Tower',
            }
          : null,
      atStop,
    }

    expect(
      selectionStatus(
        { id: kind, kind },
        activity,
        lang === 'zh' ? 'zh' : 'en',
        pose,
      ),
    ).toBe(expected)
  },
)

it('篮球传接、出手和回球时位置连续，投失的球碰到篮圈边缘', () => {
  const court = fieldFixture({
    use: 'basketball',
    name: '球场',
    frame: [
      [0, 0],
      [30, 0],
      [30, 18],
      [0, 18],
    ],
  })

  const ball = requiredFixture(
    makeTraffic({ roads: [], buildings: [], fields: [court] }).find(
      (a) => a.kind === 'ball',
    ),
  )

  for (const t of [3, 3.6, 6, 6.6, 8.3, 9.8, 12]) {
    const a = ball.pose(t - 0.0001),
      b = ball.pose(t + 0.0001)

    expect(
      Math.hypot(a.x - b.x, a.y - b.y, a.altitude! - b.altitude!),
    ).toBeLessThan(0.01)
  }

  const net = ball.pose(9.8),
    miss = ball.pose(33.8)

  expect(Math.hypot(miss.x - net.x, miss.y - net.y)).toBeCloseTo(0.225, 2)
})

it.each(['shuttle', 'van', 'cycle'])(
  '%s 在没有校界的局部路段掉头或往返时也会为弯道减速',
  (kind) => {
    const traffic = makeTraffic({
      roads: Array.from({ length: 6 }, (_, i) => ({
        kind: 'road' as const,
        id: 'road',
        use: 'service',
        points: [
          [i * 100, 0],
          [i * 100 + 40, 0],
          [i * 100 + 40, 50],
        ],
      })),
      buildings: [],
      fields: [
        roadsideGround('东球场', 525, 8),
        roadsideGround('西球场', 548, 27),
      ],
    })

    const actor = requiredFixture(traffic.find((a) => a.kind === kind))
    const turns = []
    let p = actor.pose(0)

    for (let i = 1; i <= 3000; i++) {
      const q = actor.pose(i * 0.04)

      if (!p.waiting && !q.waiting) {
        const d = q.h - p.h

        const angularSpeed =
          Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / 0.04

        if (angularSpeed > 0.2)
          turns.push((angularSpeed * (p.speed + q.speed)) / 2)
      }

      p = q
    }

    expect(turns.length).toBeGreaterThan(10)
    expect(Math.max(...turns)).toBeLessThan(2.5)
  },
)

it.each(['runner', 'cycle'])(
  '%s 越过闭合路线起点时，画面与引导线仍逐帧同步',
  async (kind) => {
    const { motionFrames } =
      await import('@/components/cqupt-campus/sim/activities/motion-frames')

    const roads: CampusRoad[] = Array.from({ length: 6 }, (_, i) => ({
      kind: 'road' as const,
      id: 'road',
      use: 'service',
      points: [
        [0, 200 + i * 15],
        [120, 200 + i * 15],
      ],
    }))

    const field = fieldFixture({
      use: 'soccer;running',
      name: '太极运动场',
      frame: [
        [0, 0],
        [140, 0],
        [140, 184],
        [0, 184],
      ],
    })

    const grounds = [
      field,
      roadsideGround('东球场', 32, 283),
      roadsideGround('西球场', 85, 283),
    ]

    const actor = requiredFixture(
      makeTraffic({ roads, fields: grounds, buildings: [] }).find(
        (a) => a.kind === kind,
      ),
    )

    const loop = actor.path

    expect(loop!.closed).toBe(true)

    // Find the actual first lap boundary in the simulation's 20 Hz ticks.
    let tick = 1

    for (; tick < 6000; tick++) {
      if (
        actor.pose(tick / 20).distance! < actor.pose((tick - 1) / 20).distance!
      )
        break
    }

    expect(tick).toBeLessThan(6000)

    const start = (tick - 1) / 20
    const frames = motionFrames((t) => [actor.pose(start + t)])

    frames.at(0)
    for (const t of [0.05, 0.0625, 0.075, 0.0875]) {
      const [pose] = frames.at(t)
      const guide = loop!.at(pose.distance!)

      expect(Math.hypot(pose.x - guide.x, pose.y - guide.y)).toBeLessThan(0.01)
      if (kind === 'runner')
        expect(pose.lap).toBe(pose.distance! > loop!.length / 2 ? 1 : 2)
    }
  },
)

it('宜伦楼与雨红莲的建筑状态显示开放用途，人员进出另列在实况中', async () => {
  const { selectionStatus } =
    await import('@/components/cqupt-campus/sim/simulation')

  const office = buildingFixture({ kind: 'building', name: '宜伦楼' })
  const hall = buildingFixture({ kind: 'building', name: '重庆邮电大学雨红莲' })

  for (const phase of ['enter', 'leave']) {
    expect(selectionStatus(office, phase, 'zh')).toBe('办公中')
    expect(selectionStatus(hall, phase, 'zh')).toBe('开放中')
  }
})

it('学术报告厅根据会场开放时间接待访客，报告期间不套用教学课表', async () => {
  const { venueActivity } =
    await import('@/components/cqupt-campus/data/venues')

  const { selectionStatus } =
    await import('@/components/cqupt-campus/sim/simulation')

  const hall = buildingFixture({ name: '学术报告厅', kind: 'building' })

  for (const floor of [1, 2, 3]) {
    const state = venueActivity(hall, 12, 10, floor)

    expect(state.period).toBeUndefined()
    expect(selectionStatus(hall, state.action, 'zh', null, floor)).toBe(
      '会场开放',
    )
  }
})
