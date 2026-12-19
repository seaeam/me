import type { Footprint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { actorLabels } from './traffic-fixture'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { CampusPath as Path } from '@/components/cqupt-campus/sim/traffic/campus-path'
import { expect, it } from 'vitest'
import {
  bodiesMeet,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'

it('窄道倒车让行时按实际后退距离报速，退到起点后停稳等待', () => {
  const car = (id: string, start: number, direction: number) => ({
    ...actorLabels,
    id,
    kind: 'car',
    pose(t: number) {
      return {
        x: start + direction * 1.5 * t,
        y: 0,
        h: direction > 0 ? 0 : Math.PI,
        speed: 1.5,
        activity: 'driving',
      }
    },
  })

  const sim = trafficController([car('a', 5.5, -1), car('z', 0, 1)])
  let previous = sim.at(0)[1]
  let reversed = false
  let held = false

  for (let tick = 1; tick <= 50; tick++) {
    const [other, p] = sim.at(tick / 10)

    expect(bodiesMeet(p, [2.2, 1.02], other, [2.2, 1.02])).toBe(false)
    if (p.x < previous.x) {
      expect(p.speed).toBeCloseTo((previous.x - p.x) * 10)
      expect(p.activity).toBe('givingWay')
      reversed = true
    } else if (reversed && p.x === 0) {
      expect(p.speed).toBe(0)
      expect(p.activity).toBe('reverseWait')
      held = true
    }

    previous = p
  }

  expect(reversed && held).toBe(true)
})

it.each([
  ['shuttle', [5.75, 1.38]],
  ['van', [2.65, 1.12]],
  ['car', [2.2, 1.02]],
  ['cycle', [0.96, 0.35]],
] as const)(
  '%s 预见较快学生横穿时逐步制动，行人先通过，再从静止逐步提速',
  (kind, size) => {
    const cruise = 1.5

    const vehicle = {
      ...actorLabels,
      id: 'vehicle',
      kind,
      pose(t: number) {
        return {
          x: -size[0] - 6 + t * cruise,
          y: 0,
          h: 0,
          speed: cruise,
          activity: 'driving',
        }
      },
    }

    const student = {
      ...actorLabels,
      id: 'walker',
      kind: 'student',
      pose(t: number) {
        return {
          x: 0,
          y: -8 + 2 * t,
          h: Math.PI / 2,
          speed: 2,
          activity: 'walking',
        }
      },
    }

    const sim = trafficController([vehicle, student])
    let [last] = sim.at(0)

    let stopped = false,
      restarted = false

    const dt = 0.05

    for (let frame = 1; frame <= 320; frame++) {
      const [p, person] = sim.at(frame * dt)

      expect(Math.abs(p.speed - last.speed)).toBeLessThanOrEqual(
        3.5 * dt + 1e-6,
      )
      expect(p.x - last.x).toBeCloseTo(((p.speed + last.speed) * dt) / 2, 3)
      expect(bodiesMeet(p, size, person, [0.31, 0.31])).toBe(false)
      expect(person.y).toBeCloseTo(-8 + 2 * frame * dt)
      if (p.speed === 0 && p.activity === 'yielding') {
        expect(p.x + size[0]).toBeLessThan(0)
        stopped = true
      }
      if (stopped && p.speed === cruise) restarted = true

      last = p
    }

    expect(stopped).toBe(true)
    expect(restarted).toBe(true)
    expect(last.x).toBeGreaterThan(5)
  },
)

it.each([
  ['shuttle', [5.75, 1.38]],
  ['van', [2.65, 1.12]],
  ['car', [2.2, 1.02]],
  ['cycle', [0.96, 0.35]],
] as const)('%s 到达前学生已走出车道时，双方保持原速通过', (kind, size) => {
  const vehicle = {
    ...actorLabels,
    kind,
    id: 'vehicle',
    pose: (t: number) => ({
      x: -size[0] - 9 + t * 4,
      y: 0,
      h: 0,
      speed: 4,
      activity: 'driving',
    }),
  }

  const walker = {
    ...actorLabels,
    kind: 'student',
    id: 'walker',
    pose: (t: number) => ({
      x: 0,
      y: size[1] - 0.12 + t * 1.4,
      h: Math.PI / 2,
      speed: 1.4,
      activity: 'walking',
    }),
  }

  const sim = trafficController([vehicle, walker])

  for (let tick = 1; tick <= 120; tick++) {
    const time = tick / 20
    const [car, person] = sim.at(time)

    expect(car.speed).toBe(4)
    expect(car.x).toBeCloseTo(vehicle.pose(time).x, 5)
    expect(person.y).toBeCloseTo(walker.pose(time).y, 5)
    expect(bodiesMeet(car, size, person, [0.31, 0.31])).toBe(false)
  }
})

it('为行人减速时仍留足前方静止校车的整段车身', () => {
  const bus = {
    ...actorLabels,
    id: 'following',
    kind: 'shuttle',
    pose: (t: number) => ({
      x: -12 + 4 * t,
      y: 0,
      h: 0,
      speed: 4,
      activity: 'driving',
    }),
  }

  const stopped = {
    ...actorLabels,
    id: 'stopped',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'boarding' }),
  }

  const crossing = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    pose: (t: number) => ({
      x: -6.65,
      y: -3 + t,
      h: Math.PI / 2,
      speed: 1,
      activity: 'walking',
    }),
  }

  const sim = trafficController([bus, stopped, crossing])
  const size: Footprint = [5.75, 1.38]

  for (let i = 0; i <= 100; i++) {
    const [rear, front] = sim.at(i / 20)

    expect(bodiesMeet(rear, size, front, size)).toBe(false)
  }
})

it.each([
  [-12, 5],
  [-7.5, 1.52],
])(
  '转弯车辆为先行或已经进入弯道的学生留足车头空间（起点 %s，步速 %s）',
  (start: number, walk) => {
    const cruise = 4.5

    const car = {
      ...actorLabels,
      id: 'car',
      kind: 'car',
      pose(t: number) {
        const along = t * cruise
        const angle = Math.min(Math.PI / 2, Math.max(0, (along - 2) / 4))

        return {
          x: 4 * (1 - Math.cos(angle)) + Math.max(0, along - 2 - 2 * Math.PI),
          y: -Math.min(2, along) - 4 * Math.sin(angle),
          h: angle - Math.PI / 2,
          speed: cruise,
          activity: 'driving',
        }
      },
    }

    const walker = {
      ...actorLabels,
      id: 'walker',
      kind: 'student',
      pose: (t: number) => ({
        x: 2,
        y: start + walk * t,
        h: Math.PI / 2,
        speed: walk,
        activity: 'walking',
      }),
    }

    const sim = trafficController([car, walker])
    let stopped = false
    let vehicle

    for (let tick = 0; tick <= 200; tick++) {
      const t = tick * 0.05
      const [p, student] = sim.at(t)

      expect(student.y).toBeCloseTo(walker.pose(t).y, 3)
      expect(student.x).toBeCloseTo(2, 3)
      expect(bodiesMeet(p, [2.2, 1.02], student, [0.31, 0.31])).toBe(false)
      expect(p.activity).not.toBe('givingWay')
      if (p.speed === 0) stopped = true

      vehicle = p
    }

    expect(stopped).toBe(true)
    expect(vehicle!.x).toBeGreaterThan(5)
  },
)

it.each([
  ['车头', 5.3],
  ['车尾', -5.3],
  ['车身中段', 0.2],
])('学生横穿时遇到已停稳的校车%s，能从近端绕过并回到原路', (_, x) => {
  const parked = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'boarding' }),
  }

  const walker = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    pose: (t: number) => ({
      x,
      y: -5 + t,
      h: Math.PI / 2,
      speed: 1,
      activity: 'walking',
    }),
  }

  const sim = trafficController([parked, walker])
  let last
  let crossed = false

  for (let i = 0; i <= 700; i++) {
    const [bus, p] = sim.at(i * 0.05)

    expect(bodiesMeet(bus, [5.75, 1.38], p, [0.31, 0.31])).toBe(false)
    if (last) {
      const step = Math.hypot(p.x - last.x, p.y - last.y)

      expect(step).toBeLessThan(0.08)
      if (Math.abs(p.y) < 2) expect(step).toBeGreaterThan(0.005)
    }
    if (Math.abs(p.y) < 0.5 && Math.sign(x) * p.x > 5.75) crossed = true

    last = p
  }

  expect(crossed).toBe(true)
  expect(last!.y).toBeGreaterThan(5)
  expect(last!.x).toBeCloseTo(x)
})

it('物理时刻的浮点尾差不会清零排队时间，过街人仍可绕过停车', () => {
  const bus = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0 }),
  }

  const walker = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    pose: (t: number) => ({ x: 5.3, y: -5 + t, h: Math.PI / 2, speed: 1 }),
  }

  const sim = trafficController([bus, walker])

  let pedestrian

  for (let i = 0; i <= 150; i++) {
    const t = i * 0.15

    sim.at(t)
    pedestrian = sim.at(t + 1e-12)[1]
  }

  expect(pedestrian!.y).toBeGreaterThan(5)
  expect(pedestrian!.x).toBeCloseTo(5.3)
})

it.each([
  ['car', 2.2],
  ['shuttle', 5.75],
  ['van', 2.65],
  ['cycle', 0.96],
])('%s 在停站校车后平顺排队，前车离站才逐步起步', (kind, halfLength) => {
  const leader = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    pose(t: number) {
      const run = Math.max(0, t - 15)
      const ramp = Math.min(3, run)

      return {
        x: 0.75 * ramp ** 2 + 4.5 * (run - ramp),
        y: 0,
        h: 0,
        speed: ramp * 1.5,
        activity: run ? 'driving' : 'boarding',
      }
    },
  }

  const follower = {
    ...actorLabels,
    id: 'rear',
    kind,
    pose: (t: number) => ({
      x: -18 - halfLength - 5.75 + 4 * t,
      y: 0,
      h: 0,
      speed: 4,
      activity: kind === 'cycle' ? 'cycling' : 'driving',
    }),
  }

  const sim = trafficController([follower, leader])
  let [last] = sim.at(0)
  let held = false

  for (let i = 1; i <= 600; i++) {
    const t = i / 20
    const [p, front] = sim.at(t)
    const gap = front.x - p.x - 5.75 - halfLength

    expect(gap).toBeGreaterThan(0.9)
    expect(p.speed - last.speed).toBeGreaterThanOrEqual(-2.501 / 20)
    expect(p.speed - last.speed).toBeLessThanOrEqual(1.601 / 20)
    expect(p.x - last.x).toBeCloseTo((last.speed + p.speed) / 40, 4)
    if (t >= 12 && t <= 15) {
      expect(p.speed).toBe(0)
      expect(gap).toBeLessThan(3)
      expect(p.waitingFor).toBe('bus')
      expect(p.activity).toBe('queued')
      held = true
    }

    last = p
  }

  expect(held).toBe(true)
  expect(last.speed).toBe(4)
})

it('同车道跟随慢车时持续行驶，旁边车道上的慢车不限制本车', () => {
  const vehicle = (id: string, x: number, y: number, speed: number) => ({
    ...actorLabels,
    id,
    kind: 'car',
    pose: (t: number) => ({
      x: x + speed * t,
      y,
      h: 0,
      speed,
      activity: 'driving',
    }),
  })

  const sim = trafficController([
    vehicle('rear', 0, 0, 5),
    vehicle('next lane', 8, 3, 0.5),
    vehicle('lead', 19, 0, 2),
  ])

  for (let i = 1; i <= 500; i++) {
    const [rear, , front] = sim.at(i / 20)

    expect(rear.speed).toBeGreaterThan(1.9)
    if (i < 25) expect(rear.speed).toBe(5)
    if (i > 360) {
      expect(rear.speed).toBeCloseTo(2, 1)
      expect(front.x - rear.x - 4.4).toBeGreaterThan(2.5)
      expect(front.x - rear.x - 4.4).toBeLessThan(5.5)
    }
  }
})

it.each([true, false])(
  '弯后停车也提前跟车制动，两辆车是否共用整条路线 %s',
  async (shared) => {
    const { CampusPath: Path } =
      await import('@/components/cqupt-campus/sim/traffic/campus-path')

    const lane = new Path(
      [
        [0, 0],
        [27, 0],
        [27, 50],
      ],
      8,
    )

    const leadLane = shared
      ? lane
      : new Path(
          [
            [0, 0],
            [27, 0],
            [27, 50],
            [50, 50],
          ],
          8,
        )

    const stop = 37

    const lead = {
      ...actorLabels,
      id: 'bus',
      kind: 'shuttle',
      path: leadLane,
      pose: () => ({
        ...leadLane.at(stop),
        distance: stop,
        speed: 0,
        activity: 'boarding',
      }),
    }

    const rear = {
      ...actorLabels,
      id: 'rear',
      kind: 'car',
      path: lane,
      pose: (t: number) => {
        const d = 9 + 4 * t

        return { ...lane.at(d), distance: d, speed: 4, activity: 'driving' }
      },
    }

    const sim = trafficController([rear, lead])
    let [last] = sim.at(0)

    for (let i = 1; i <= 300; i++) {
      const [p, bus] = sim.at(i * 0.05)

      expect(bodiesMeet(p, [2.2, 1.02], bus, [5.75, 1.38])).toBe(false)
      expect(p.speed - last.speed).toBeGreaterThanOrEqual(-0.126)
      last = p
    }

    expect(last.speed).toBe(0)
    expect(stop - last.distance! - 2.2 - 5.75).toBeGreaterThan(0.9)
    expect(stop - last.distance! - 2.2 - 5.75).toBeLessThan(3)
  },
)

it('两条行程共用路口的入口和出口时，同向车队保持车距通过', async () => {
  const { campusDrives } =
    await import('@/components/cqupt-campus/sim/traffic/road-network')

  const trunk: Coordinate[] = [
    [-70, 0],
    [0, 0],
    [35, 0],
  ]

  const network = campusDrives(
    [
      {
        kind: 'road' as const,
        id: 'road',
        use: 'service',
        points: [...trunk, [105, 0]],
      },
      {
        kind: 'road' as const,
        id: 'road',
        use: 'service',
        points: [
          [0, -60],
          [0, 0],
          [0, 60],
        ],
      },
      {
        kind: 'road' as const,
        id: 'road',
        use: 'service',
        points: [
          [35, 0],
          [35, 65],
        ],
      },
    ],
    [],
  )

  const lead = network.lane([...trunk, [105, 0]])
  const rear = network.lane([...trunk, [35, 65]])

  const sim = trafficController(
    [lead, rear].map((path, i) => ({
      ...actorLabels,
      id: 'car-' + i,
      kind: 'car',
      path,
      pose(t) {
        const distance = 48 - i * 14 + t * 4

        return { ...path.at(distance), distance, speed: 4, activity: 'driving' }
      },
    })),
  )

  for (let i = 0; i <= 218; i++) {
    const [front, back] = sim.at(i / 20)

    expect(back.speed).toBe(4)
    expect(front.x - back.x).toBeCloseTo(14)
  }
})

it('冲突车道已有车辆过路口时，来车在预约区外平顺停下并在清空后起步', () => {
  const gate = { key: 'junction', distance: 50 }

  const vehicle = (id: string, start: number, speed: number, axis: string) => {
    const path = {
      length: 150,
      junctions: [gate],
      at(d: number) {
        return axis === 'east'
          ? { x: d - 50, y: 0, h: 0 }
          : { x: 0, y: d - 50, h: Math.PI / 2 }
      },
    }

    return {
      ...actorLabels,
      id,
      kind: 'car',
      path,
      pose(t: number) {
        const distance = start + speed * t

        return { ...path.at(distance), distance, speed, activity: 'driving' }
      },
    }
  }

  const sim = trafficController([
    vehicle('east', 39, 1, 'east'),
    vehicle('north', 18, 4, 'north'),
  ])

  let last = sim.at(0)[1]
  let waited = false

  for (let i = 1; i <= 700; i++) {
    const [cross, p] = sim.at(i * 0.05)

    expect(bodiesMeet(cross, [2.2, 1.02], p, [2.2, 1.02])).toBe(false)
    expect(p.speed - last.speed).toBeGreaterThanOrEqual(-0.126)
    expect(p.speed - last.speed).toBeLessThanOrEqual(0.081)
    expect(p.y - last.y).toBeCloseTo((p.speed + last.speed) * 0.025, 4)
    if (p.speed === 0) {
      expect(p.y).toBeLessThanOrEqual(-17.2)
      expect(p.activity).toBe('yielding')
      waited = true
    }

    last = p
  }

  expect(waited).toBe(true)
  expect(last.y).toBeGreaterThan(10)
})

it('原行程还在加减速时，跟车卡片的速度仍与每一帧实际驶过的距离相符', () => {
  const lead = {
    ...actorLabels,
    id: 'lead',
    kind: 'car',
    pose: (t: number) => ({
      x: 9 + t * 1.6,
      y: 0,
      h: 0,
      speed: 1.6,
      activity: 'driving',
    }),
  }

  const rear = {
    ...actorLabels,
    id: 'rear',
    kind: 'car',
    pose: (t: number) => ({
      x: 3.6 * t + (1.4 / 0.65) * (1 - Math.cos(0.65 * t)),
      y: 0,
      h: 0,
      speed: 3.6 + 1.4 * Math.sin(0.65 * t),
      activity: 'driving',
    }),
  }

  const sim = trafficController([rear, lead])
  let [last] = sim.at(0)

  for (let i = 1; i <= 160; i++) {
    const [p] = sim.at(i * 0.12)

    expect(p.x - last.x).toBeCloseTo((last.speed + p.speed) * 0.06, 3)
    last = p
  }
})

it.each([
  ['shuttle', [5.75, 1.38]],
  ['van', [2.65, 1.12]],
  ['car', [2.2, 1.02]],
  ['cycle', [0.96, 0.35]],
] as const)(
  '学生绕开横停校车后仍能绕过迎面的 %s 并走回人行道',
  (kind, size) => {
    const parked = (
      id: string,
      kind: string,
      x: number,
      y: number,
      h: number,
    ) => ({ ...actorLabels, id, kind, pose: () => ({ x, y, h, speed: 0 }) })

    const across = parked('across', 'shuttle', 0.2, 0, 0)
    const facing = parked('facing', kind, -5.7, 2.2 + size[0], -Math.PI / 2)

    const student = {
      ...actorLabels,
      id: 'student',
      kind: 'student',
      pose: (t: number) => ({ x: 0, y: -8 + t, h: Math.PI / 2, speed: 1 }),
    }

    const sim = trafficController([across, facing, student])
    let previous = sim.at(0)[2]

    for (let tick = 1; tick <= 960; tick++) {
      const [bus, vehicle, person] = sim.at(tick * 0.05)

      expect(bodiesMeet(person, [0.31, 0.31], bus, [5.75, 1.38])).toBe(false)
      expect(bodiesMeet(person, [0.31, 0.31], vehicle, size)).toBe(false)
      expect(
        Math.hypot(person.x - previous.x, person.y - previous.y),
      ).toBeLessThan(0.065)
      previous = person
    }

    expect(previous.y).toBeGreaterThan(18)
    expect(previous.x).toBeCloseTo(0)
  },
)

it.each([Math.PI, Math.PI / 2])(
  '行人以 %s 弧度相遇，提前绕过对方，持续前进并在错开后归位',
  (angle) => {
    const walkers = [0, angle].map((h, i) => ({
      ...actorLabels,
      id: 'walker-' + i,
      kind: 'student',
      pose: (t: number) => ({
        x: (t - 4) * Math.cos(h),
        y: (t - 4) * Math.sin(h),
        h,
        speed: 1,
        activity: 'walking',
      }),
    }))

    const sim = trafficController(walkers)
    let early = false
    let previous = sim.at(0)

    for (let tick = 1; tick <= 220; tick++) {
      const t = tick / 20
      const poses = sim.at(t)
      const [a, b] = poses
      const gap = Math.hypot(a.x - b.x, a.y - b.y)

      const offset = poses.map((p, i) => {
        const nominal = walkers[i].pose(t)

        const advance =
          (p.x - previous[i].x) * Math.cos(nominal.h) +
          (p.y - previous[i].y) * Math.sin(nominal.h)

        expect(advance).toBeGreaterThan(0.003)
        expect(p.speed).toBeGreaterThan(0)

        return Math.abs(p.y * Math.cos(nominal.h) - p.x * Math.sin(nominal.h))
      })

      if (gap > 2 && t < 4 && Math.max(...offset) > 0.15) early = true

      expect(bodiesMeet(a, [0.31, 0.31], b, [0.31, 0.31])).toBe(false)
      if (t > 10) expect(Math.max(...offset)).toBeLessThan(0.02)

      previous = poses
    }

    expect(early).toBe(true)
  },
)

it('拐过盲角才遇见迎面学生时，从第一步就绕身通过', () => {
  const walkers = [1, -1].map((direction) => ({
    ...actorLabels,
    id: 'walker-' + direction,
    kind: 'student',
    pose: (t: number) => ({
      x: direction * (t - 0.4),
      y: 0,
      h: direction < 0 ? Math.PI : 0,
      speed: 1,
    }),
  }))

  const sim = trafficController(walkers)
  let previous = sim.at(0)

  for (let tick = 1; tick <= 100; tick++) {
    const poses = sim.at(tick / 20)

    for (const [i, p] of poses.entries()) {
      expect(
        Math.hypot(p.x - previous[i].x, p.y - previous[i].y),
      ).toBeGreaterThan(0.01)
    }

    expect(
      Math.hypot(poses[0].x - poses[1].x, poses[0].y - poses[1].y),
    ).toBeGreaterThan(0.58)
    previous = poses
  }

  expect(previous[0].x - previous[1].x).toBeGreaterThan(6)
})

it('两人迎面贴墙行走时共用围墙外的空间，连续绕开并归位', () => {
  const walkers = [1, -1].map((direction) => ({
    ...actorLabels,
    id: 'walker-' + direction,
    kind: 'student',
    clearSidewalk: (_x: number, y: number) => y < 0.3 && y > -2.5,
    pose: (t: number) => ({
      x: direction * (t - 4),
      y: 0,
      h: direction < 0 ? Math.PI : 0,
      speed: 1,
    }),
  }))

  const sim = trafficController(walkers)
  let previous = sim.at(0)

  for (let tick = 1; tick <= 200; tick++) {
    const poses = sim.at(tick / 20)

    for (const [i, p] of poses.entries()) {
      expect(
        Math.hypot(p.x - previous[i].x, p.y - previous[i].y),
      ).toBeGreaterThan(0.01)
      expect(walkers[i].clearSidewalk(p.x, p.y)).toBe(true)
    }

    expect(
      Math.hypot(poses[0].x - poses[1].x, poses[0].y - poses[1].y),
    ).toBeGreaterThan(0.58)
    previous = poses
  }

  expect(previous.every((p) => Math.abs(p.y) < 0.05)).toBe(true)
  expect(previous[0].x - previous[1].x).toBeGreaterThan(10)
})

it('下车乘客出现在近身弯道时，学生立刻侧身绕过', () => {
  const bus = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 30, y: 30, h: 0, speed: 0 }),
  }

  const people = [1, -1].map((direction, i) => ({
    ...actorLabels,
    id: 'person-' + i,
    kind: i ? 'rider' : 'student',
    vehicleId: i ? 'bus' : undefined,
    pose: (t: number) => ({
      x: i ? 0.4 : t - 0.4,
      y: 0,
      h: direction < 0 ? Math.PI : 0,
      speed: i ? 0 : 1,
      activity: i ? 'fromShuttle' : 'walking',
    }),
  }))

  const sim = trafficController([...people, bus])
  let [previous] = sim.at(0)

  for (let tick = 1; tick <= 100; tick++) {
    const [p, q] = sim.at(tick / 20)

    expect(Math.hypot(p.x - previous.x, p.y - previous.y)).toBeGreaterThan(0.01)
    if (!q.hidden)
      expect(bodiesMeet(p, [0.31, 0.31], q, [0.31, 0.31])).toBe(false)

    previous = p
  }

  expect(previous.x).toBeGreaterThan(3)
})

it('迎面遇到离站乘客时，学生在行路中从围墙另一侧绕过', () => {
  const bus = {
    ...actorLabels,
    id: 'bus',
    kind: 'shuttle',
    pose: () => ({ x: 30, y: 30, h: 0, speed: 0 }),
  }

  const passenger = {
    ...actorLabels,
    id: 'rider',
    kind: 'rider',
    vehicleId: 'bus',
    pose: (t: number) => ({
      x: 4 - t,
      y: 0,
      h: Math.PI,
      speed: 1,
      activity: 'fromShuttle',
    }),
  }

  const walker = {
    ...actorLabels,
    id: 'walker',
    kind: 'student',
    clearSidewalk: (_x: number, y: number) => y < 0.3,
    pose: (t: number) => ({
      x: t - 4,
      y: 0,
      h: 0,
      speed: 1,
      activity: 'walking',
    }),
  }

  const sim = trafficController([walker, passenger, bus])
  let early = false

  for (let i = 1; i <= 220; i++) {
    const [p, q] = sim.at(i / 20)

    expect(bodiesMeet(p, [0.31, 0.31], q, [0.31, 0.31])).toBe(false)
    expect(p.y).toBeLessThan(0.3)
    expect(p.speed).toBeGreaterThan(0)
    if (q.x - p.x > 2 && p.y < -0.15) early = true
  }

  expect(early).toBe(true)

  const [p] = sim.at(12)

  expect(p.y).toBeCloseTo(0)
  expect(p.x).toBeGreaterThan(7)
})

it('经过台阶入口的路人提前绕开上台阶的访客，访客保持在阶梯上', () => {
  const people = [0, Math.PI].map((h, i) => ({
    ...actorLabels,
    id: String(i),
    kind: 'student',
    pose: (t: number) => ({
      x: (t - 4) * Math.cos(h),
      y: 0,
      h,
      speed: 1,
      ramp: i ? 0.4 : 0,
      activity: i ? 'upSteps' : 'walking',
    }),
  }))

  const sim = trafficController(people)
  let clear = false

  for (let i = 1; i <= 200; i++) {
    const [walker, visitor] = sim.at(i / 20)

    expect(visitor.y).toBe(0)
    expect(walker.speed).toBeGreaterThan(0)
    expect(visitor.speed).toBeGreaterThan(0)
    if (visitor.x - walker.x > 2 && Math.abs(walker.y) > 0.15) clear = true
  }

  expect(clear).toBe(true)
})

it.each([
  [4, 1, 'walker'],
  [1, 2, 'car'],
  [2, 2, 'car'],
])(
  '车速 %s 和步速 %s 同时抵达时 %s 提前等候，双方随后通过',
  (drive, walk, slower) => {
    const car = {
      ...actorLabels,
      id: 'car',
      kind: 'car',
      pose: (t: number) => ({
        x: drive * (t - 4),
        y: 0,
        h: 0,
        speed: drive,
        activity: 'driving',
      }),
    }

    const walker = {
      ...actorLabels,
      id: 'walker',
      kind: 'student',
      pose: (t: number) => ({
        x: 0,
        y: walk * (t - 4),
        h: Math.PI / 2,
        speed: walk,
        activity: 'walking',
      }),
    }

    const sim = trafficController([car, walker])
    let waited = false
    let end

    for (let tick = 1; tick <= 240; tick++) {
      const t = tick / 20
      const [vehicle, student] = sim.at(t)

      expect(bodiesMeet(vehicle, [2.2, 1.02], student, [0.31, 0.31])).toBe(
        false,
      )
      if (slower === 'walker') {
        expect(vehicle.x).toBeCloseTo(car.pose(t).x, 3)
        if (student.speed === 0 && student.y < -1.33) waited = true
      } else {
        expect(student.y).toBeCloseTo(walker.pose(t).y, 3)
        if (vehicle.speed === 0 && vehicle.x < -2.51) waited = true
      }

      end = [vehicle.x, student.y]
    }

    expect(waited).toBe(true)
    expect(Math.min(...end!)).toBeGreaterThan(2)
  },
)

it('起点长期被车身占住时，后车等前车清空后才从起点进入车道', () => {
  const slow = {
    ...actorLabels,
    id: 'loading',
    kind: 'shuttle',
    pose: (t: number) => ({
      x: Math.max(0, t - 5) * 4,
      y: 0,
      h: 0,
      speed: t <= 5 ? 0 : 4,
    }),
  }

  const next = {
    ...actorLabels,
    id: 'waiting',
    kind: 'car',
    entryClock: 0,
    pose: (t: number) => ({
      x: 0,
      y: 0,
      h: 0,
      speed: 0,
      activity: 'loading',
      distance: t,
    }),
  }

  const sim = trafficController([slow, next])
  let entered = false

  for (let tick = 0; tick < 110; tick++) {
    const [a, b] = sim.at(tick / 10)

    if (!b.hidden) {
      expect(bodiesMeet(a, [5.75, 1.38], b, [2.2, 1.02])).toBe(false)
      entered = true
    }
  }

  expect(entered).toBe(true)
})

it('凌晨待班的普通学生在原步道起点有空位后开始晨间行程', () => {
  const actor = {
    ...actorLabels,
    id: 'resident',
    kind: 'student',
    entryClock: 0,
    service: { rank: 0.25 },
    pose: (t: number) => ({
      x: 5 + t,
      y: 0,
      h: 0,
      speed: 1,
      activity: 'walking',
    }),
    stopover() {
      throw Error('凌晨待班者没有实际到访建筑')
    },
  }

  const neighbour = {
    ...actorLabels,
    id: 'neighbour',
    kind: 'student',
    pose: (t: number) => ({ x: 5, y: Math.max(0, t - 43), h: 0, speed: 0 }),
  }

  const sim = trafficController([actor, neighbour])
  let first

  for (let tick = 0; tick <= 550; tick++) {
    const t = tick / 10
    const [p, q] = sim.at(t, 4 + t / 15)

    if (p.hidden) continue

    expect(bodiesMeet(p, [0.25, 0.22], q, [0.25, 0.22])).toBe(false)
    first ??= p
  }

  expect(first?.activity).toBe('walking')
  expect(first!.x).toBeCloseTo(5, 0)
  expect(first!.entrance).toBeFalsy()
})

it('校车和配送车在窄弯互等时，小车退回宽处让校车通过', () => {
  const out = new Path(
    [
      [0, -4],
      [8, -4],
      [12, 0],
      [18, 0],
      [22, -4],
      [100, -4],
    ],
    0.8,
  )

  const back = new Path(
    [
      [32, 4],
      [24, 4],
      [20, 0],
      [10, 0],
      [6, 4],
      [-100, 4],
    ],
    0.8,
  )

  const bus = {
    ...actorLabels,
    id: 'coach',
    kind: 'shuttle',
    path: out,
    pose: (t: number) => ({
      ...out.at(t * 2),
      distance: t * 2,
      speed: 2,
      activity: 'driving',
    }),
  }

  const van = {
    ...actorLabels,
    id: 'delivery',
    kind: 'van',
    path: back,
    pose: (t: number) => ({
      ...back.at(t * 1.2),
      distance: t * 1.2,
      speed: 1.2,
      activity: 'driving',
    }),
  }

  const sim = trafficController([bus, van])
  let reversed = false
  let end

  for (let tick = 0; tick <= 450; tick++) {
    const [a, b] = sim.at(tick * 0.1)

    expect(bodiesMeet(a, [5.75, 1.38], b, [2.65, 1.12])).toBe(false)
    reversed ||= b.activity === 'givingWay'
    end = [a.x, b.x]
  }

  expect(reversed, JSON.stringify(end)).toBe(true)
  expect(end![0]).toBeGreaterThan(23)
  expect(end![1]).toBeLessThan(5)
})

it('晨班时钟仍为负数时，路口倒车按实际步长退回', () => {
  function van(id: string, reverse: boolean) {
    const path = {
      length: 100,
      at: (d: number) => ({
        x: reverse ? 26 - d : d,
        y: 0,
        h: reverse ? Math.PI : 0,
      }),
    }

    const timetable = {
      road: path,
      timeAt: (d: number) => d,
      dwell: 0,
      stops: [],
      start: 0,
      end: 50,
    }

    return {
      ...actorLabels,
      id,
      kind: 'van',
      entryClock: -20,
      cruise: 2,
      service: { rank: 0.01 },
      path,
      pose: (t: number) => {
        const elapsed = t + 20

        return {
          ...path.at(elapsed * 2),
          distance: elapsed * 2,
          road: path,
          roadAlong: elapsed * 2,
          speed: 2,
          activity: 'driving',
          timetable,
          secondsToExit: 50 - elapsed,
        }
      },
    }
  }

  const sim = trafficController([van('van-a', false), van('van-z', true)])

  let last,
    reversed = false

  for (let n = 0; n <= 420; n++) {
    const t = n / 10
    const [a, b] = sim.at(t, 4 + t / 15)

    if (!b.hidden && last && !last.hidden)
      expect(Math.abs(b.x - last.x)).toBeLessThan(0.21)
    if (!b.hidden && !a.hidden)
      expect(bodiesMeet(a, [2.65, 1.12], b, [2.65, 1.12])).toBe(false)
    if (b.activity === 'givingWay') reversed = true

    last = b
  }

  expect(reversed).toBe(true)
})

it('学生绕过近处车头时，停稳的校车留在原处直到行人走开', () => {
  const bus = {
    ...actorLabels,
    kind: 'shuttle',
    id: 'bus',
    pose: (t: number) => ({ x: t * 3, y: 0, h: 0, speed: 3 }),
  }

  const walker = {
    ...actorLabels,
    kind: 'student',
    id: 'walker',
    pose: (t: number) => ({
      x: 8 + Math.cos(2.5) * t,
      y: -1 + Math.sin(2.5) * t,
      h: 2.5,
      speed: 1,
    }),
  }

  const sim = trafficController([bus, walker])

  let last = -Infinity,
    paused = false

  for (let n = 0; n < 200; n++) {
    const [coach, p] = sim.at(n / 10)

    expect(bodiesMeet(coach, [5.75, 1.38], p, [0.31, 0.31])).toBe(false)
    expect(coach.x).toBeGreaterThanOrEqual(last)
    paused ||= coach.speed === 0
    last = coach.x
  }

  expect(paused).toBe(true)
  expect(last).toBeGreaterThan(14)
})

it('两辆对向校车间没有可用绕行空间时，行人退回路缘让车驶过再横穿', () => {
  const bus = (id: string, x: number, y: number, dir: number) => ({
    ...actorLabels,
    id,
    kind: 'shuttle',
    pose: (t: number) => ({
      x,
      y: y + dir * Math.max(0, t - 4) * 3,
      h: (dir * Math.PI) / 2,
      speed: t <= 4 ? 0 : 3,
    }),
  })

  const walker = {
    ...actorLabels,
    id: 'crossing',
    kind: 'student',
    clearSidewalk: (x: number, y: number) => y > -3 && y < 8,
    pose: (t: number) => ({ x: 5 - t * 1.5, y: 0, h: Math.PI, speed: 1.5 }),
  }

  const sim = trafficController([
    bus('up', 0, -4, 1),
    bus('down', 2.8, 8, -1),
    walker,
  ])

  let end

  for (let n = 0; n <= 600; n++) {
    const [a, b, p] = sim.at(n / 10)

    expect(bodiesMeet(a, [5.75, 1.38], p, [0.31, 0.31])).toBe(false)
    expect(bodiesMeet(b, [5.75, 1.38], p, [0.31, 0.31])).toBe(false)
    end = [a.y, b.y, p.x]
  }

  expect(end![0], JSON.stringify(end)).toBeGreaterThan(15)
  expect(end![1]).toBeLessThan(-5)
  expect(end![2]).toBeLessThan(-5)
})

it('同一校门多辆车等候时，已经开过一趟的车在等候车辆之后再次入场', () => {
  const path = { length: 8, at: (d: number) => ({ x: d, y: 0, h: 0 }) }

  const car = (id: string) => ({
    ...actorLabels,
    id,
    kind: 'car',
    path,
    cruise: 8,
    service: { rank: 0.01 },
    entryClock: 0,
    pose(t: number) {
      const phase = t % 2
      const hidden = phase < 0.5 || phase >= 1.5

      return {
        ...path.at(Math.max(0, phase - 0.5) * 8),
        hidden,
        speed: hidden ? 0 : 8,
      }
    },
  })

  const sim = trafficController(['a', 'b', 'c'].map(car))
  let previous = [true, true, true]
  const arrivals = []

  for (let tick = 0; tick <= 150; tick++) {
    const p = sim.at(tick / 10)

    for (let i = 0; i < p.length; i++)
      if (previous[i] && !p[i].hidden) arrivals.push(i)

    previous = p.map((s) => Boolean(s.hidden))
  }

  expect(arrivals.slice(0, 3)).toEqual([0, 1, 2])
})

it('到达交叉点前横向车已经驶离时，不在空路上刹停', () => {
  const sim = trafficController([
    {
      ...actorLabels,
      id: 'cross',
      kind: 'car',
      pose: (t) => ({
        x: 0,
        y: t * 5,
        h: Math.PI / 2,
        speed: 5,
        activity: 'driving',
      }),
    },
    {
      ...actorLabels,
      id: 'next',
      kind: 'car',
      pose: (t) => ({
        x: -12 + 5 * t,
        y: 0,
        h: 0,
        speed: 5,
        activity: 'driving',
      }),
    },
  ])

  for (let i = 0; i < 60; i++) {
    const [cross, next] = sim.at(i * 0.05)

    expect(bodiesMeet(cross, [2.2, 1.02], next, [2.2, 1.02])).toBe(false)
    expect(next.speed).toBeCloseTo(5)
  }
})

it('相邻停车位都容得下完整车身时，后车能驶完最后一米并开始停车计时', () => {
  const path = { length: 100, at: (x: number) => ({ x, y: 0, h: 0 }) }

  const sim = trafficController([
    {
      ...actorLabels,
      id: 'parked',
      kind: 'car',
      path,
      pose: () => ({
        ...path.at(53.7),
        distance: 53.7,
        speed: 0,
        activity: 'parkedCar',
      }),
    },
    {
      ...actorLabels,
      id: 'arriving',
      kind: 'car',
      path,
      pose: (t) => ({
        ...path.at(Math.min(48, 46 + t)),
        distance: Math.min(48, 46 + t),
        speed: t < 2 ? 1 : 0,
        nextStopAlong: 48,
        activity: t < 2 ? 'driving' : 'parkedCar',
      }),
    },
  ])

  for (let i = 0; i <= 100; i++) {
    const [parked, arriving] = sim.at(i * 0.05)

    expect(bodiesMeet(parked, [2.2, 1.02], arriving, [2.2, 1.02])).toBe(false)
    if (i === 100) expect(arriving.activity).toBe('parkedCar')
  }
})
