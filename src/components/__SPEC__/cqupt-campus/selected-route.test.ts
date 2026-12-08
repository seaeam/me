// @vitest-environment jsdom
import { InterleavedBufferAttribute, type BufferAttribute } from 'three'
import type { CampusMonument } from '@/components/cqupt-campus/kernel/model-types'
import type { CampusRoad } from '@/components/cqupt-campus/kernel/model-types'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const { selectedRoute } =
  await import('@/components/cqupt-campus/renderer/selected-route')

function interleaved(attribute: BufferAttribute | InterleavedBufferAttribute) {
  if (!(attribute instanceof InterleavedBufferAttribute))
    throw new Error('Expected interleaved route geometry')

  return attribute
}

const boundary: Coordinate[] = [
  [0, -5],
  [23, -5],
  [23, 5],
  [12.35, 5],
  [12.35, -2],
  [12.15, -2],
  [12.15, 5],
  [0, 5],
  [0, -5],
]

const road = { length: 40, at: (x: number) => ({ x, y: 0, h: 0 }) }
const slope = (x: number) => x * 0.2

it.each([
  ['student', 0],
  ['cycle', 0.9],
  ['car', 2.1],
  ['van', 2.6],
  ['shuttle', 5.7],
])('%s 的剩余虚线变短再变长时复用显存，只画本帧的路线和终点', (kind, reach) => {
  const guide = selectedRoute(road, () => 0, kind)
  const service = kind === 'shuttle' || kind === 'van'
  let original

  try {
    for (const distance of [2, 18, 12]) {
      guide.update({ ...road.at(distance), distance, road, nextStopAlong: 30 })

      const g = guide.line.geometry
      const first = interleaved(g.getAttribute('instanceStart'))
      const nose = distance + reach
      const ring = service || kind === 'student'
      const dashes = Math.ceil((road.length - nose) / 1.6)

      original ??= first.data
      expect(first.data === original).toBe(true)
      expect(g.instanceCount).toBe(dashes + (ring ? 32 : 0))
      expect(first.getX(0)).toBeCloseTo(nose)
      expect(g.boundingBox!.min.x).toBeCloseTo(nose)
      if (ring) {
        const center = service ? 30 + reach : road.length

        expect(first.getX(dashes)).toBeCloseTo(center + (service ? 3.2 : 1.1))
      }
    }
  } finally {
    guide.dispose()
  }
})

it.each([
  ['car', 2.1],
  ['cycle', 0.9],
  ['van', 2.6],
  ['shuttle', 5.7],
])(
  '%s 的车头略微偏向弯道内侧时，引导线在第一笔内接回车道',
  async (kind, reach) => {
    const { CampusPath: Path } =
      await import('@/components/cqupt-campus/sim/traffic/campus-path')

    const lane = new Path(
      [
        [0, 0],
        [16, 0],
        [16, 12],
        [28, 12],
      ],
      0.22,
    )

    const trace = selectedRoute(lane, slope, kind)
    const distance = 16 - 1.4 * reach
    const front = { x: distance + reach / Math.hypot(1, 0.2), z: 0.06 }

    try {
      trace.update(
        { ...lane.at(distance), distance, speed: 2, terminal: true },
        0,
        front,
      )

      const starts = trace.line.geometry.getAttribute('instanceStart')
      const ends = trace.line.geometry.getAttribute('instanceEnd')

      expect(starts.getX(0)).toBeCloseTo(front.x, 4)
      expect(starts.getZ(0)).toBeCloseTo(front.z, 4)

      const x = ends.getX(0),
        y = ends.getZ(0)

      const mapped = lane.at(lane.nearest(x, y))

      expect(Math.hypot(mapped.x - x, mapped.y - y)).toBeLessThan(0.001)
    } finally {
      trace.dispose()
    }
  },
)

it.each([
  ['car', 2.1],
  ['cycle', 0.9],
  ['van', 2.6],
  ['shuttle', 5.7],
])('%s 在坡道弯前的车头仍在线上，虚线应沿车道转弯', async (kind, reach) => {
  const { CampusPath: Path } =
    await import('@/components/cqupt-campus/sim/traffic/campus-path')

  const lane = new Path(
    [
      [0, 0],
      [16, 0],
      [16, 12],
      [28, 12],
    ],
    0.22,
  )

  const trace = selectedRoute(lane, slope, kind)

  try {
    for (const returning of [false, true]) {
      const direction = returning ? -1 : 1
      const travelled = (returning ? 12 : 16) - 1.4 * reach
      const distance = returning ? lane.length - travelled : travelled
      const nose = distance + (direction * reach) / Math.hypot(1, 0.2)
      const front = lane.at(nose)

      trace.update(
        { ...lane.at(distance), distance, returning, speed: 2, terminal: true },
        Number(returning),
        { x: front.x, z: front.y },
      )

      const ends = trace.line.geometry.getAttribute('instanceEnd')

      for (let i = 0; i < 4; i++) {
        const p = lane.at(nose + direction * (i * 1.6 + 0.8))

        expect(ends.getX(i)).toBeCloseTo(p.x, 4)
        expect(ends.getZ(i)).toBeCloseTo(p.y, 4)
      }
    }
  } finally {
    trace.dispose()
  }
})

it.each([
  ['student', 0],
  ['rider', 0],
  ['runner', 0],
  ['player', 0],
  ['cycle', 0.9],
  ['car', 2.1],
  ['van', 2.6],
  ['shuttle', 5.7],
])('%s 减速至停稳时每帧对齐实际位置，重新起步时立即接上', (kind, nose) => {
  const route = selectedRoute(road, () => 0, kind)

  function move(x: number, speed: number, time: number) {
    route.update(
      {
        ...road.at(x),
        route: road,
        distance: x,
        activity: 'yielding',
        speed,
        terminal: true,
        walkingHome: kind === 'player',
      },
      time,
    )
    expect(route.line.geometry.attributes.instanceStart.getX(0)).toBeCloseTo(
      x + nose,
    )
  }

  move(10, 1, 0)
  move(10.04, 0, 0.05)
  move(10.06, 0, 0.07)

  const stopped = route.line.geometry

  move(10.06, 0, 1)
  expect(route.line.geometry).toBe(stopped)
  move(10.08, 0.2, 1.02)
  route.dispose()
})

it.each([
  ['car', 2.1],
  ['cycle', 0.9],
  ['shuttle', 5.7],
  ['van', 2.6],
])('%s 在坡顶驶出时，最后一笔虚线一直连到实际车头越过出口', (kind, reach) => {
  const grade = 0.45
  const route = selectedRoute(road, (x) => grade * x, kind)
  const distance = road.length - reach * 0.96
  const front = distance + reach / Math.hypot(1, grade)

  function update(travel: number) {
    route.update(
      {
        ...road.at(distance + travel),
        distance: distance + travel,
        terminal: true,
      },
      travel,
      { x: front + travel, z: 0 },
    )
  }

  update(0)
  expect(route.line.visible).toBe(true)
  expect(route.line.geometry.attributes.instanceStart.getX(0)).toBeCloseTo(
    front,
    5,
  )
  expect(route.line.geometry.attributes.instanceEnd.getX(0)).toBeCloseTo(
    road.length,
    5,
  )
  update(road.length - front + 0.001)
  expect(route.line.visible).toBe(false)
  route.dispose()
})

it.each(['student', 'car', 'cycle', 'shuttle', 'van'])(
  '%s 的引导线裁到校界，保留边缘内的半段虚线和实际地面高度',
  (kind) => {
    const route = selectedRoute(road, slope, kind, 1, boundary)
    const pose = { distance: 2, terminal: true }

    route.update(pose, 0)

    const start = route.line.geometry.getAttribute('instanceStart')
    const end = route.line.geometry.getAttribute('instanceEnd')

    for (let i = 0; i < route.line.geometry.instanceCount; i++) {
      const a = start.getX(i),
        b = end.getX(i)

      expect(Math.max(a, b)).toBeLessThanOrEqual(23)
      expect(a < 12.35 - 1e-6 && b > 12.15 + 1e-6).toBe(false)
      expect(end.getY(i)).toBeCloseTo(slope(b) + 0.24)
    }

    route.update({ distance: 30, terminal: true }, 1)
    expect(route.line.visible).toBe(false)
    route.dispose()
  },
)

it('校界外的下一站不显示标签，仍可看见校内的剩余路线', () => {
  const route = selectedRoute(road, slope, 'van', 1, boundary)

  expect(route.update({ distance: 2, road, nextStopAlong: 35 }, 0)).toBeNull()
  expect(route.line.visible).toBe(true)
  route.dispose()
})

it.each(['student', 'rider', 'player', 'shuttle', 'van', 'car', 'cycle'])(
  '%s 的目的地在校界外时，地图边缘只留下通向出口的虚线',
  (kind) => {
    const path = { ...road, length: 23.4 }
    const reach = { shuttle: 5.7, van: 2.6 }[kind] ?? 0
    const trace = selectedRoute(path, () => 0, kind, 1, boundary)

    const stop = trace.update(
      {
        ...path.at(3),
        distance: 3,
        route: path,
        road: path,
        nextStopAlong: path.length - reach,
        walkingHome: kind === 'player',
      },
      0,
    )

    expect(stop).toBeNull()
    expect(trace.line.visible).toBe(true)
    for (const name of ['instanceStart', 'instanceEnd']) {
      const points = trace.line.geometry.getAttribute(name)

      for (let i = 0; i < trace.line.geometry.instanceCount; i++)
        expect(points.getZ(i)).toBeCloseTo(0, 5)
    }

    trace.dispose()
  },
)

it('小汽车停车等候时，剩余行程仍从当前车头指向原出口', () => {
  const route = selectedRoute(road, () => 0, 'car')

  for (const [time, distance, activity] of [
    [0, 12, 'driving'],
    [0.1, 12, 'yielding'],
    [0.4, 12, 'yielding'],
    [0.7, 12.3, 'driving'],
  ] as const) {
    expect(route.update({ distance, activity }, time)).toBeNull()
    expect(route.line.visible).toBe(true)

    const start = route.line.geometry.getAttribute('instanceStart')

    expect(start.getX(0)).toBeCloseTo(distance + 2.1)
    expect(start.getX(route.line.geometry.instanceCount - 1)).toBeGreaterThan(
      38,
    )
  }

  route.dispose()
})

it('乘客走向车门时只画剩余步行虚线和小圆环，上车即收起', () => {
  const route = selectedRoute(road, slope, 'rider')

  const pose = {
    x: 32,
    y: 0,
    distance: 32,
    route: road,
    activity: 'boardingShuttle',
  }

  route.update(pose, 0)
  expect(route.line.visible).toBe(true)

  const points = route.line.geometry.getAttribute('instanceStart')

  const ring = route.line.geometry.instanceCount - 32

  expect(points.getX(0)).toBeCloseTo(32)
  expect(points.getX(ring)).toBeCloseTo(41.1)
  expect(points.getY(0)).toBeCloseTo(slope(32) + 0.24)
  expect(points.getY(ring)).toBeCloseTo(slope(41.1) + 0.55 + 0.24)
  route.update({ ...pose, hidden: true, carrier: 'shuttle-1' }, 0.02)
  expect(route.line.visible).toBe(false)
  route.dispose()
})

it.each([
  ['car', 2.1],
  ['cycle', 0.9],
  ['shuttle', 5.7],
  ['van', 2.6],
  ['student', 0],
  ['runner', 0],
  ['rider', 0],
])(
  '%s 在两次路线刷新之间暂停，第一笔虚线停在最后一帧的实际位置',
  (kind, nose) => {
    const route = selectedRoute(road, slope, kind)

    const pose = (x: number) => ({
      ...road.at(x),
      distance: x,
      road,
      route: road,
      nextStopAlong: 28,
      roadAlong: x,
    })

    route.update(pose(4), 1)
    route.update(pose(4.8), 1.12, undefined, true)

    const geometry = route.line.geometry

    expect(geometry.attributes.instanceStart.getX(0)).toBeCloseTo(4.8 + nose)
    route.update(pose(4.8), 1.12, undefined, true)
    expect(route.line.geometry).toBe(geometry)
    route.dispose()
  },
)

it.each([
  ['car', 2.1],
  ['cycle', 0.9],
  ['van', 2.6],
  ['shuttle', 5.7],
  ['student', 0],
  ['rider', 0],
  ['runner', 0],
  ['player', 0],
])(
  '%s 在校园全景和近景中每一帧都从当前位置起笔，站点留在原处',
  (kind, reach) => {
    const trace = selectedRoute(road, slope, kind)
    const service = kind === 'van' || kind === 'shuttle'

    try {
      for (const [time, zoom] of [
        [0, 0.65],
        [1 / 60, 0.65],
        [2 / 60, 32],
        [3 / 60, 32],
      ] as const) {
        const speed = 0.25
        const x = 5 + time * speed

        const pose = {
          ...road.at(x),
          road,
          distance: x,
          roadAlong: x,
          speed,
          route: road,
          nextStopAlong: 28,
          walkingHome: kind === 'player',
        }

        // Earlier callers supplied their viewport zoom as a trailing argument.
        const update: (
          ...args: [...Parameters<typeof trace.update>, zoom?: number]
        ) => ReturnType<typeof trace.update> = trace.update

        const stop = update(
          pose,
          time,
          reach ? { x: x + reach, z: 0 } : null,
          false,
          zoom,
        )

        const first = trace.line.geometry.getAttribute('instanceStart')
        const end = trace.line.geometry.getAttribute('instanceEnd')

        expect(first.getX(0)).toBeCloseTo(x + reach, 4)
        expect(end.getX(0) - first.getX(0)).toBeCloseTo(0.8, 4)

        const ring = trace.line.geometry.instanceCount - 32

        if (service) {
          if (!stop) throw new Error('Missing service stop marker')

          expect(stop[0]).toBeCloseTo(28 + reach / Math.hypot(1, 0.2))
          expect(first.getX(ring)).toBeCloseTo(stop[0] + 3.2)
        } else {
          expect(stop).toBeNull()
          if (['student', 'rider', 'player'].includes(kind))
            expect(first.getX(ring)).toBeCloseTo(road.length + 1.1)
        }
      }
    } finally {
      trace.dispose()
    }
  },
)

it('长路线分段裁剪和逐笔裁剪一致，保留跨过校界凹口的半笔', async () => {
  const { clipRouteSegments } =
    await import('@/components/cqupt-campus/kernel/route-boundary')

  const outline: Coordinate[] = [
    [-5, -24],
    [140, -24],
    [140, 24],
    [72.3, 24],
    [72.3, -2],
    [72.1, -2],
    [72.1, 24],
    [-5, 24],
    [-5, -24],
  ]

  const dashes = Array.from({ length: 150 }, (_, i) => [
    i,
    slope(i),
    0,
    i + 0.8,
    slope(i + 0.8),
    0,
  ])

  expect(clipRouteSegments(dashes.flat(), outline)).toEqual(
    dashes.flatMap((segment) => clipRouteSegments(segment, outline)),
  )
})

it.each(['student', 'cycle', 'car', 'van', 'shuttle'])(
  '%s 移动一帧且虚线段数不变时，原绘图缓冲直接更新线头',
  (kind) => {
    const trace = selectedRoute(road, () => 0, kind)

    const move = (distance: number, time: number) =>
      trace.update(
        { ...road.at(distance), distance, terminal: true },
        time,
        null,
        false,
      )

    try {
      move(4.1, 0)

      const geometry = trace.line.geometry
      const buffer = interleaved(geometry.attributes.instanceStart).data
      const first = buffer.array[0]
      const version = buffer.version

      move(4.12, 1 / 60)
      expect(trace.line.geometry.attributes.instanceStart.count).toBe(
        buffer.count,
      )
      expect(trace.line.geometry).toBe(geometry)
      expect(interleaved(geometry.attributes.instanceEnd).data).toBe(buffer)
      expect(buffer.version).toBeGreaterThan(version)
      expect(buffer.array[0] - first).toBeCloseTo(0.02, 4)
    } finally {
      trace.dispose()
    }
  },
)

it.each(['shuttle', 'van'])(
  '%s 的停靠圆环与显示帧同步，校车关门后换站，配送车到货即标下一站',
  async (kind) => {
    const { motionFrames } =
      await import('@/components/cqupt-campus/sim/activities/motion-frames')

    const { throughService } =
      await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

    const lane = { ...road, length: 150 }
    const trip = throughService(lane, lane, 5, 7)
    const arrival = trip.runs[0].stops[0].arrival
    const frames = motionFrames((t) => [trip(arrival - 0.04 + t)])
    const [first] = frames.at(0)
    const guide = selectedRoute(first.route!, () => 0, kind)

    try {
      const arriving = requiredFixture(guide.update(first, 0))

      for (const t of [0.05, 0.075, 0.088]) {
        const [pose] = frames.at(t)

        expect(pose.x).toBeLessThan(arriving[0] - (kind === 'van' ? 2.6 : 5.7))
        expect(pose.waiting).toBe(false)
        expect(pose.speed).toBeGreaterThan(0)
        expect(guide.update(pose, t)).toEqual(arriving)
      }

      const [stopped] = frames.at(0.1)

      expect(stopped.waiting).toBe(true)
      expect(stopped.speed).toBe(0)
      for (const t of [0.1, 1, 7.05]) {
        const [dwell] = frames.at(t)
        const marker = requiredFixture(guide.update(dwell, t))

        expect(dwell.waiting).toBe(true)
        if (kind === 'shuttle') expect(marker).toEqual(arriving)
        else expect(marker[0]).toBeGreaterThan(arriving[0])
      }

      const [departed] = frames.at(7.15)

      expect(departed.waiting).toBe(false)
      expect(guide.update(departed, 7.15)![0]).toBeGreaterThan(arriving[0])
    } finally {
      guide.dispose()
    }
  },
)

it.each(['student', 'rider', 'cycle', 'car', 'van', 'shuttle'])(
  '%s 在最后一个可见画面仍有引导线，交接或离场后同时消失',
  async (kind) => {
    const { motionFrames } =
      await import('@/components/cqupt-campus/sim/activities/motion-frames')

    const frames = motionFrames((t) => [
      {
        ...road.at(10),
        speed: 0,
        route: t < 0.05 ? road : null,
        distance: 10,
        terminal: true,
        hidden: t >= 0.05,
        carrier: kind === 'rider' && t >= 0.05 ? 'shuttle-1' : null,
      },
    ])

    const guide = selectedRoute(road, () => 0, kind)

    try {
      frames.at(0)
      for (const t of [0.05, 0.075, 0.099, 0.1]) {
        const [pose] = frames.at(t)

        guide.update(pose, t)
        expect(guide.line.visible).toBe(t < 0.1)
      }
    } finally {
      guide.dispose()
    }
  },
)

it.each(['shuttle', 'van'])(
  '%s 在两帧之间到站时，车头、虚线和停靠标记在实际停车时刻对齐',
  async (kind) => {
    const { motionFrames } =
      await import('@/components/cqupt-campus/sim/activities/motion-frames')

    const { throughService } =
      await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

    const { frontOffset }: { frontOffset: Record<string, number> } =
      await import('@/components/cqupt-campus/models/actor-model')

    const lane = { ...road, length: 150 }
    const trip = throughService(lane, lane, 5, 7)
    const arrival = trip.runs[0].stops[0].arrival
    const frames = motionFrames((t) => [trip(arrival - 0.025 + t)])
    const [first] = frames.at(0)
    const guide = selectedRoute(first.route!, () => 0, kind)

    try {
      for (const t of [0.06, 0.074, 0.076, 0.09, 0.1]) {
        const actual = trip(arrival + t - 0.075)
        const [shown] = frames.at(t)

        expect(shown.waiting).toBe(actual.waiting)
        expect(shown.x).toBeCloseTo(actual.x, 7)
        expect(shown.speed).toBeCloseTo(actual.speed, 7)
        expect(shown.roadAlong).toBeCloseTo(actual.roadAlong!, 7)
        if (actual.waiting) expect(shown.atStop).toBeCloseTo(actual.atStop!, 7)

        const marker = requiredFixture(guide.update(shown, t, null, false))
        const firstDash = guide.line.geometry.getAttribute('instanceStart')

        const stop =
          kind === 'shuttle' && actual.waiting
            ? actual.roadAlong
            : actual.nextStopAlong

        expect(firstDash.getX(0)).toBeCloseTo(actual.x + frontOffset[kind], 5)
        expect(marker[0]).toBeCloseTo(stop! + frontOffset[kind], 5)
      }
    } finally {
      guide.dispose()
    }
  },
)

it.each(['shuttle', 'van'])(
  '%s 离站跨过路段接缝的第一帧，车头和引导线同时从站位起步',
  async (kind) => {
    const { motionFrames } =
      await import('@/components/cqupt-campus/sim/activities/motion-frames')

    const { throughService } =
      await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

    const { frontOffset }: { frontOffset: Record<string, number> } =
      await import('@/components/cqupt-campus/models/actor-model')

    const lane = { ...road, length: 150 }
    const trip = throughService(lane, lane, 5, 7)
    const departure = trip.runs[0].stops[0].arrival + 7
    const frames = motionFrames((t) => [trip(departure - 0.025 + t)])

    frames.at(0)
    for (const t of [0.06, 0.08, 0.09, 0.099]) {
      const [shown] = frames.at(t)
      const actual = trip(departure + t - 0.075)
      const guide = selectedRoute(shown.route!, () => 0, kind)

      try {
        expect(shown.x).toBeCloseTo(actual.x, 7)
        expect(shown.roadAlong).toBeCloseTo(actual.roadAlong!, 7)
        expect(shown.distance).toBeCloseTo(actual.distance, 7)
        expect(shown.speed).toBeCloseTo(actual.speed, 7)
        expect(shown.waiting).toBe(actual.waiting)
        if (actual.waiting) expect(shown.atStop).toBeCloseTo(actual.atStop!, 7)

        expect(shown.route).toBe(actual.route)

        const marker = requiredFixture(guide.update(shown, t))
        const first = guide.line.geometry.getAttribute('instanceStart')

        const target =
          kind === 'shuttle' && actual.waiting
            ? actual.roadAlong
            : actual.nextStopAlong

        expect(first.getX(0)).toBeCloseTo(actual.x + frontOffset[kind], 5)
        expect(marker[0]).toBeCloseTo(target! + frontOffset[kind], 5)
      } finally {
        guide.dispose()
      }
    }
  },
)

it.each(['student', 'rider', 'runner', 'player'])(
  '%s 往返经过短弯和门厅转角时，每一笔都按实际行走里程落在路径上',
  async (kind) => {
    const { CampusPath: Path } =
      await import('@/components/cqupt-campus/sim/traffic/campus-path')

    const walk = new Path(
      [
        [0, 0],
        [3.6, 0],
        [3.6, 1.35],
        [6.5, 1.35],
        [6.5, 8.4],
      ],
      0.25,
    )

    const guide = selectedRoute(walk, (x, y, s) => s! * 0.08, kind)

    try {
      for (const returning of [false, true]) {
        const start = returning ? walk.length - 0.31 : 0.31

        guide.update(
          {
            ...walk.at(start),
            distance: start,
            route: walk,
            returning,
            walkingHome: true,
          },
          Number(returning),
        )

        const direction = returning ? -1 : 1
        const remaining = returning ? start : walk.length - start
        const first = guide.line.geometry.getAttribute('instanceStart')
        const last = guide.line.geometry.getAttribute('instanceEnd')

        const dashes = guide.line.geometry.instanceCount - 32

        for (let i = 0; i < dashes; i++) {
          for (const [points, offset] of [
            [first, 0],
            [last, 0.8],
          ] as const) {
            const along =
              start + direction * Math.min(remaining, i * 1.6 + offset)

            const target = walk.at(along)

            expect(
              Math.hypot(points.getX(i) - target.x, points.getZ(i) - target.y),
            ).toBeLessThan(0.0001)
            expect(points.getY(i)).toBeCloseTo(along * 0.08 + 0.24, 5)
          }
        }

        expect(dashes).toBe(Math.ceil(remaining / 1.6))
      }
    } finally {
      guide.dispose()
    }
  },
)

it('学生在入口侧身让行后，目的地圆环仍落在实际楼层的高度', () => {
  const walk = { length: 5, at: (d: number) => ({ x: d, y: 0, h: 0 }) }
  const guide = selectedRoute(walk, (x, y, distance = 0) => distance, 'student')

  try {
    for (const returning of [false, true]) {
      const start = returning ? 3 : 2

      guide.update(
        { distance: start, x: start, y: 0.7, returning },
        Number(returning),
      )

      const first = guide.line.geometry.getAttribute('instanceStart')

      expect(first.getZ(0)).toBeCloseTo(0.7)
      expect(first.getY(0)).toBeCloseTo(start + 0.24)
      expect(first.getY(guide.line.geometry.instanceCount - 32)).toBeCloseTo(
        (returning ? 0 : walk.length) + 0.24,
      )
    }
  } finally {
    guide.dispose()
  }
})

it.each(['shuttle', 'van', 'car', 'cycle'])(
  '%s 倒车避让时收起前进路线，重新向前时从当前车头恢复',
  async (kind) => {
    const { frontOffset }: { frontOffset: Record<string, number> } =
      await import('@/components/cqupt-campus/models/actor-model')

    const route = selectedRoute(road, () => 0, kind)

    function frame(
      distance: number,
      activity: string,
      time: number,
      speed = 1,
    ) {
      const pose = {
        ...road.at(distance),
        distance,
        road,
        roadAlong: distance,
        nextStopAlong: 30,
        activity,
        speed,
      }

      return route.update(pose, time, { x: distance + frontOffset[kind], z: 0 })
    }

    frame(20, 'driving', 0)
    expect(route.line.visible).toBe(true)

    const backing = frame(19.8, 'givingWay', 0.05)

    expect(route.line.visible).toBe(false)
    expect(backing).toBeNull()

    const held = frame(19.8, 'reverseWait', 0.1, 0)

    expect(route.line.visible).toBe(false)
    expect(held).toBeNull()

    const stop = frame(19.8, 'yielding', 0.15, 0)

    expect(route.line.visible).toBe(true)
    expect(route.line.geometry.attributes.instanceStart.getX(0)).toBeCloseTo(
      19.8 + frontOffset[kind],
    )
    expect(stop).toEqual(
      ['shuttle', 'van'].includes(kind) ? [30 + frontOffset[kind], 0] : null,
    )
    frame(20, 'driving', 0.2)
    expect(route.line.geometry.attributes.instanceStart.getX(0)).toBeCloseTo(
      20 + frontOffset[kind],
    )
    route.dispose()
  },
)

it('选中往返的通勤骑行者，路线指到当趟离开校园的校门', async () => {
  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const outline: Coordinate[] = [
    [0, -5],
    [100, -5],
    [100, 60],
    [0, 60],
    [0, -5],
  ]

  const roads: CampusRoad[] = Array.from({ length: 6 }, (_, i) => ({
    kind: 'road' as const,
    id: 'road',
    use: 'service',
    points: [
      [0, i * 10],
      [100, i * 10],
    ],
  }))

  const gates: CampusMonument[] = [
    { id: 'gate-west', kind: 'monument', name: '崇文门', center: [0, 0] },
    { id: 'gate-east', kind: 'monument', name: '腾飞门', center: [100, 0] },
  ]

  const cycle = requiredFixture(
    makeTraffic({
      roads,
      fields: [],
      buildings: [],
      boundary: outline,
      monuments: gates,
    }).find((actor) => actor.kind === 'cycle'),
  )

  const seen = new Set()

  for (let t = 0; t < 120; t++) {
    const p = cycle.pose(t)

    if (p.hidden || p.x < 40 || p.x > 60) continue

    const gate = gates[Number(Math.cos(p.h) > 0)]

    expect(p.destination).toBe(gate.name)

    const guide = selectedRoute(p.route!, () => 0, 'cycle', 1, outline)

    try {
      const stop = requiredFixture(guide.update(p, t))

      expect(Math.abs(stop[0] - gate.center[0])).toBeLessThan(0.6)
      seen.add(p.destination)
    } finally {
      guide.dispose()
    }
  }

  expect(seen.size).toBe(2)
})

it('离站乘客的引导线收在可见的校门，实际走过校界后收起圆环', () => {
  const path = { length: 30, at: (d: number) => ({ x: d, y: 0, h: 0 }) }

  const map: Coordinate[] = [
    [0, -6],
    [20, -6],
    [20, 6],
    [0, 6],
    [0, -6],
  ]

  const guide = selectedRoute(path, () => 0, 'rider', 1, map)

  try {
    const frame = (distance: number) =>
      guide.update({
        ...path.at(distance),
        distance,
        route: path,
        activity: 'fromShuttle',
        destination: '向东出校园',
        destinationAlong: 19.95,
      })

    expect(frame(8)).toEqual([19.95, 0])
    expect(guide.line.visible).toBe(true)
    expect(frame(20.1)).toBeNull()
    expect(guide.line.visible).toBe(false)
  } finally {
    guide.dispose()
  }
})
