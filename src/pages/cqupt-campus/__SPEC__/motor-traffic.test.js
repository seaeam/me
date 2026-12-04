import { expect, it } from 'vitest'
import { throughService } from '../motor-traffic'
import { admits } from '../attendance'

it('校车按公布的运营时段从七点半开班，二十二点起停止发车', () => {
  const bus = { kind: 'shuttle', service: { rank: 0.01 } }

  expect(admits(bus, 7 + 29 / 60)).toBe(false)
  expect(admits(bus, 7.5)).toBe(true)
  expect(admits(bus, 21 + 59 / 60)).toBe(true)
  expect(admits(bus, 22)).toBe(false)
})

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
    service: { rank: 0.001 },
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
