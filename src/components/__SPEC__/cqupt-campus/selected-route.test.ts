// @vitest-environment jsdom
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const { selectedRoute } =
  await import('@/components/cqupt-campus/renderer/selected-route')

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

it('校界外的下一站不显示标签，仍可看见校内的剩余路线', () => {
  const route = selectedRoute(road, slope, 'van', 1, boundary)

  expect(route.update({ distance: 2, road, nextStopAlong: 35 }, 0)).toBeNull()
  expect(route.line.visible).toBe(true)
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
