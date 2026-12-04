import { expect, it } from 'vitest'
import { roadCars, throughService } from '../motor-traffic'
import { Path } from '../../post/components/factory-yard/vendor/yard/kernel/path'
import { admits } from '../attendance'

it.each([0.01, 0.99])(
  '校车按公布时段开收班，不受晚间客流系数 %s 影响',
  (rank) => {
    const bus = { kind: 'shuttle', service: { rank } }

    expect(admits(bus, 7 + 29 / 60)).toBe(false)
    expect(admits(bus, 7.5)).toBe(true)
    expect(admits(bus, 21 + 59 / 60)).toBe(true)
    expect(admits(bus, 22)).toBe(false)
  },
)

it.each([
  ['校车', 5.5, 7, 100],
  ['配送车', 4, 12, 100],
  ['短站距校车', 5.5, 7, 18],
])(
  '%s 中途停靠前减速、停稳后起步，两端校门连续通行',
  (_, cruise, dwell, length) => {
    const lane = (direction) => ({
      length,
      at: (d) => ({
        x: direction * d,
        y: direction,
        h: direction === 1 ? 0 : Math.PI,
      }),
    })

    const pose = throughService(lane(1), lane(-1), cruise, dwell)
    const dt = 0.05
    let previous = pose(0)

    const arrivals = [],
      departures = []

    let lastArrival

    for (let i = 1; i <= 4400; i++) {
      const current = pose(i * dt)

      if (!previous.hidden && !current.hidden) {
        const change = (current.speed - previous.speed) / dt

        expect(change).toBeGreaterThanOrEqual(-2.501)
        expect(change).toBeLessThanOrEqual(1.601)
        expect(current.roadAlong - previous.roadAlong).toBeCloseTo(
          ((previous.speed + current.speed) * dt) / 2,
          2,
        )
        if (current.waiting && !previous.waiting) {
          expect(current.speed).toBe(0)
          arrivals.push(current.atStopNumber)
          lastArrival = i * dt
        }
        if (!current.waiting && previous.waiting) {
          expect(i * dt - lastArrival).toBeCloseTo(dwell, 1)
          departures.push(previous.atStopNumber)
        }
      }
      if (current.hidden && !previous.hidden && previous.inbound) {
        expect(previous.speed).toBeGreaterThan(0)
        break
      }

      previous = current
    }

    expect(arrivals).toEqual([1, 2, 1, 2])
    expect(departures).toEqual(arrivals)
  },
)

it.each([
  ['全程含两次停站和加减速，避免发出赶不及收班的车', 0, 53, true],
  ['车尾段已经过完两站，仍可在收班前到达', 38, 3, false],
])('%s', async (_, offset, available, hidden) => {
  const { trafficController } = await import('../traffic-controller')
  const lane = { length: 100, at: (x) => ({ x, y: 0, h: 0 }) }
  const trip = throughService(lane, lane, 4, 5)

  const shuttle = {
    id: 'bus',
    kind: 'shuttle',
    service: { rank: 0.99 },
    cruise: 4,
    entryClock: -offset,
    path: lane,
    pose: (t) => trip(t + offset),
  }

  const [vehicle] = trafficController([shuttle]).at(0, 22 - available / 15)

  expect(Boolean(vehicle.hidden)).toBe(hidden)
})

it.each(['shuttle', 'van'])(
  '%s 晚班驶出的一端就是次日返程发车的一端',
  async (kind) => {
    const { trafficController } = await import('../traffic-controller')
    const outbound = { length: 200, at: (x) => ({ x, y: 1.45, h: 0 }) }

    const inbound = {
      length: 200,
      at: (d) => ({ x: 200 - d, y: -1.45, h: Math.PI }),
    }

    const trip = throughService(outbound, inbound, 5, 7)
    const shift = trip.runs[0].end - 1

    const actor = {
      id: kind,
      kind,
      cruise: 5,
      service: { rank: 0.01 },
      path: outbound,
      entryClock: -shift,
      pose: (t) => trip(t + shift),
    }

    const sim = trafficController([actor])
    let stopped = false

    for (let i = 0; i < 2500; i++) {
      const t = i * 0.1,
        hour = (20.75 + t / 15) % 24

      const [p] = sim.at(t, hour)

      if (p.activity === 'offDuty') stopped = true
      if (stopped && hour < 15 && !p.hidden) {
        expect(p.inbound).toBe(true)
        expect(p.x).toBeGreaterThan(198)

        return
      }
    }

    throw Error('未见次日返程发车')
  },
)

it.each([
  ['car', 4.5, 0],
  ['shuttle', 5.5, 7],
  ['van', 4, 12],
  ['cycle', 3.8, 0],
])(
  '%s 入急弯前减速，弯中控制横向加速度，回到直道后逐步提速',
  (kind, cruise, dwell) => {
    const points = [
      [0, 0],
      [35, 0],
      [35, 45],
    ]

    const lane = new Path(points, 4)
    const back = new Path(points.toReversed(), 4)

    lane.stations = back.stations = []

    let trip

    if (kind === 'car') {
      let actor

      roadCars(
        { paths: [lane], metres: 60 },
        (_, path, pose) => (actor = { path, pose }),
      )
      trip = (t) => actor.pose(actor.entryClock + t)
    } else {
      trip = throughService(lane, back, cruise, dwell)
    }

    const dt = 0.04
    let p = trip(0)

    const before = [],
      turning = [],
      after = []

    for (let i = 1; i <= 2000 && p.distance < 56; i++) {
      const q = trip(i * dt)
      const accel = (q.speed - p.speed) / dt

      expect(accel).toBeGreaterThanOrEqual(-2.501)
      expect(accel).toBeLessThanOrEqual(1.601)
      expect(q.distance - p.distance).toBeCloseTo(
        ((q.speed + p.speed) * dt) / 2,
        2,
      )
      if (q.distance > 30 && q.distance < 31) before.push(q.speed)
      if (q.h > 0.1 && q.h < 1.45) turning.push(q.speed ** 2 / 4)
      if (q.distance > 40 && q.distance < 42) after.push(q.speed)

      p = q
    }

    expect(p.distance).toBeGreaterThanOrEqual(56)
    expect(Math.min(...before)).toBeLessThan(cruise - 0.2)
    expect(Math.max(...turning)).toBeLessThanOrEqual(2)
    expect(Math.max(...after)).toBeGreaterThan(Math.sqrt(2 * 4))
    expect(p.speed).toBeCloseTo(cruise)
  },
)
