import { expect, it } from 'vitest'
import { campusDay, makeTraffic } from '../simulation'
import { visitFixture } from './visit-fixture'

it('模拟一天经过六分钟，暂停冻结人物，快进只拨动六小时', () => {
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

  const bus = traffic.find((a) => a.kind === 'shuttle')
  const rider = traffic.find((a) => a.kind === 'rider')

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

it('同一座图书馆的模拟借阅会依次经过入场、阅读与离场', async () => {
  const { venueActivity } = await import('../venues')
  const library = { name: '数字图书馆' }

  expect(venueActivity(library, 0, 10).action).toBe('enter')
  expect(venueActivity(library, 8, 10).action).toBe('reading')
  expect(venueActivity(library, 27, 10).action).toBe('leave')
  expect(venueActivity(library, 32, 10).completed).toBe(1)
  expect(venueActivity(library, 32, 3).open).toBe(false)
})

it('模拟阵雨渐强渐弱，暂停时雨势和雨线一同停止', () => {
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

it('模拟半场篮球可以选到球，传球后换人持球，投篮时球离地', () => {
  const items = makeTraffic({
    roads: [],
    buildings: [],
    fields: [
      {
        use: 'basketball',
        name: '球场',
        frame: [
          [0, 0],
          [30, 0],
          [30, 18],
          [0, 18],
        ],
      },
    ],
  })

  const ball = items.find((a) => a.kind === 'ball')

  expect(ball).toBeDefined()
  expect(ball.pose(1).carrier).toBe('player-1')
  expect(ball.pose(4).carrier).toBe('player-2')
  expect(ball.pose(9).activity).toBe('shooting')
  expect(ball.pose(9).altitude).toBeGreaterThan(2.5)
  expect(ball.pose(12).score).toBe(2)
})

it('地图与道路轮廓交叠时，在墙前留出整辆校车的长度', () => {
  const wall = {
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
  }

  const actors = makeTraffic({
    roads: [
      {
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

  const bus = actors.find((a) => a.kind === 'shuttle')

  expect(bus).toBeDefined()
  for (let t = 0; t < 60; t += 0.25) {
    const { x, y } = bus.pose(t)

    expect(Math.abs(x - 60) > 15.5 || Math.abs(y) > 13.3).toBe(true)
  }
})

it('路口的行人与校车相遇时有一方让行，车身不穿过行人', async () => {
  const { trafficController } = await import('../traffic-controller')

  const route = [
    {
      id: 'bus',
      kind: 'shuttle',
      pose: (t) => ({
        x: -9 + 2 * t,
        y: 0,
        h: 0,
        speed: 2,
        activity: 'driving',
      }),
    },
    {
      id: 'walker',
      kind: 'student',
      pose: (t) => ({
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
  const { shuttleSelection } = await import('../simulation')
  const s = shuttleSelection()
  const rider = { place: { id: 'rider-1', kind: 'rider' }, pose: {} }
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
  const { place, student } = visitFixture()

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

it('模拟场馆闭馆时来访学生在坡道前等候，开放后继续同一段行程', async () => {
  const { trafficController } = await import('../traffic-controller')

  const { student } = visitFixture({ name: '测试餐厅', id: 'dining' })
  const sim = trafficController([student])
  const [atDoor] = sim.at(24, 2)

  expect(atDoor).toMatchObject({ activity: 'closed', indoor: null, speed: 0 })

  const [still] = sim.at(38, 2)

  expect([still.x, still.y]).toEqual([atDoor.x, atDoor.y])

  const [inside] = sim.at(48, 12)

  expect(inside).toMatchObject({
    indoor: 'dining',
    activity: 'lunch',
    seated: true,
  })
})

it('两名学生同时经过路口时留出肩宽，先行的人通过后另一人继续走', async () => {
  const { trafficController } = await import('../traffic-controller')

  const students = [
    {
      id: 'walker-x',
      kind: 'student',
      pose: (t) => ({ x: t - 3, y: 0, h: 0, speed: 1, activity: 'walking' }),
    },
    {
      id: 'walker-y',
      kind: 'student',
      pose: (t) => ({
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
  const { trafficController } = await import('../traffic-controller')

  const pedestrians = [
    [7.05, -8.81, 0.02],
    [12.54, -6.65, 3.75],
  ].map(([x, y, h], i) => ({
    id: 'walker-' + i,
    kind: 'student',
    pose: (t) => ({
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
  const { trafficController } = await import('../traffic-controller')

  const walkers = [0, 1].map((i) => ({
    id: 'w' + i,
    kind: 'student',
    pose: (t) => ({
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
  const roads = Array.from({ length: 8 }, (_, i) => ({
    use: 'service',
    points: [
      [0, i * 35],
      [420, i * 35],
    ],
  }))

  const actors = makeTraffic({ roads, fields: [], buildings: [] })
  const onLastStreet = actors.filter((a) => Math.abs(a.pose(0).y - 245) < 8)

  expect(
    onLastStreet.filter((a) => a.kind === 'student').length,
  ).toBeGreaterThanOrEqual(6)

  const cars = onLastStreet.filter((a) => a.kind === 'car')

  expect(cars.length).toBeGreaterThanOrEqual(5)
  expect(cars.every((a) => a.path.closed)).toBe(true)

  const lanes = cars.map((a) => a.pose(0)).filter((p) => p.x > 5 && p.x < 415)
  const forward = lanes.find((p) => Math.cos(p.h) > 0.98)
  const back = lanes.find((p) => Math.cos(p.h) < -0.98)

  expect(forward).toBeDefined()
  expect(back).toBeDefined()
  expect(Math.abs(forward.y - back.y)).toBeGreaterThan(1.9)
})

it('抵达停靠点的一帧也要让行，不能借由速度变零挤进车身', async () => {
  const { trafficController } = await import('../traffic-controller')

  const car = {
    id: 'car',
    kind: 'car',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0 }),
  }

  const student = {
    id: 'walker',
    kind: 'student',
    pose: (t) => ({ x: 0, y: t < 1 ? 2 : 0.9, h: 0, speed: t < 1 ? 1 : 0 }),
  }

  const [, walker] = trafficController([car, student]).at(2)

  expect(walker.y).toBe(2)
})

it('同一教学楼的课堂按校园钟上下课，午间和夜间没有课', async () => {
  const { venueActivity } = await import('../venues')
  const hall = { name: '第二教学楼', kind: 'building' }

  expect(venueActivity(hall, 1, 9.25).action).toBe('class')
  expect(venueActivity(hall, 1, 9.85).action).toBe('break')
  expect(venueActivity(hall, 1, 12.5).action).toBe('break')
  expect(venueActivity(hall, 1, 14.2).action).toBe('class')
  expect(venueActivity(hall, 1, 23).open).toBe(false)
})

it('阵雨前运动员离开球场，持球人带走篮球，雨中走到宿舍再停下', async () => {
  const { trafficController } = await import('../traffic-controller')

  const field = {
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
  }

  const dorm = {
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
  }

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
    if (arrived && t > 160 && ['offball', 'dribbling'].includes(p.activity))
      returned = true
    if (previous)
      expect(Math.hypot(p.x - previous.x, p.y - previous.y)).toBeLessThan(2)

    previous = p
  }

  expect([left, held, arrived, returned]).toEqual([true, true, true, true])
})

it('候车位置已有人时乘客站在同侧空位，车门前留出肩宽', async () => {
  const { trafficController } = await import('../traffic-controller')

  const bus = {
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 20, y: 0, h: 0, speed: 0 }),
  }

  const rider = {
    id: 'passenger',
    kind: 'rider',
    vehicleId: 'bus',
    pose: () => ({ x: 20, y: 3, h: 0, speed: 0, activity: 'waiting' }),
  }

  const walker = {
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
  const { roadCircuit } = await import('../motor-traffic')

  const { Path } =
    await import('../../post/components/factory-yard/vendor/yard/kernel/path')

  const { trafficController, bodiesMeet } =
    await import('../traffic-controller')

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
  ]) {
    const path = roadCircuit(new Path(points))

    for (const start of [5, 24, 57]) {
      vehicles.push({
        id: 'car-' + vehicles.length,
        kind: 'car',
        pose(t) {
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
  const { trafficController } = await import('../traffic-controller')
  const { student } = visitFixture()
  const sim = trafficController([student])
  let seat

  for (let t = 0; t <= 55; t += 0.25) {
    const [p] = sim.at(t, 9.25)

    if (p.seated) seat ??= [p.x, p.y]
    if (seat) expect([p.x, p.y, p.activity]).toEqual([...seat, 'class'])
  }

  expect(seat).toBeDefined()

  const [leaving] = sim.at(55.5, 9.85)

  expect(leaving).toMatchObject({ seated: false, activity: 'leave' })
  expect(Math.hypot(leaving.x - seat[0], leaving.y - seat[1])).toBeLessThan(1)
})
