import { loadCampusModel } from './read-campus-geometry'
import type { Footprint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { contains } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

it('四条线路的双向候车标记落在该方向乘客实际等候前门的位置', () => {
  const actors = makeTraffic(loadCampusModel())

  for (const bus of actors.filter((actor) => actor.lineNumber)) {
    for (const inbound of [false, true]) {
      const order = inbound ? [...bus.stations!].reverse() : bus.stations
      const stops = bus.boardingStops?.[Number(inbound)]

      expect(stops?.size).toBe(order!.length)

      for (const [index, station] of order!.entries()) {
        const trip = actors.find(
          ({ vehicleId, shuttleTrip }) =>
            vehicleId === bus.id &&
            shuttleTrip?.origin?.number === index + 1 &&
            shuttleTrip.road.stations![0].station!.id === order![0].id,
        )!.shuttleTrip

        const kerb = trip!.origin!.footway.at(trip!.origin!.footway.length)

        expect(stops!.get(station.id)).toEqual([kerb.x, kerb.y])
      }
    }
  }
})

it('二号线双向的跨站乘客在首站上车，中间站继续乘坐，末站走下后门', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(loadCampusModel())
  const bus = requiredFixture(actors.find((a) => a.lineNumber === 2))
  const riders = actors.filter((p) => p.vehicleId === bus.id)

  const through = riders.filter(
    ({ shuttleTrip: t }) =>
      t!.origin?.number === 1 && t!.destination?.number === 3,
  )

  expect(new Set(through.map((r) => r.shuttleTrip!.road)).size).toBe(2)
  for (const rider of through) {
    const trip = rider.shuttleTrip
    const start = trip!.origin!.arrival + bus.entryClock! - 5

    const travellers = [bus, ...riders].map((a) => ({
      ...a,
      pose: (t: number) => a.pose(start + t),
    }))

    const index = travellers.findIndex((a) => a.id === rider.id)
    const sim = trafficController(travellers)
    const events = new Set()

    for (
      let t = 0;
      t < trip!.destination!.arrival - trip!.origin!.arrival + 30;
      t += 0.2
    ) {
      const poses = sim.at(t, 10)

      const vehicle = poses[0],
        p = poses[index]

      if (vehicle.atStopNumber === 1 && p.activity === 'boardingShuttle')
        events.add('board')
      if (vehicle.atStopNumber === 2) {
        expect(p.carrier).toBe(bus.id)
        expect([p.x, p.y]).toEqual([vehicle.x, vehicle.y])
        events.add('stay')
      }
      if (vehicle.atStopNumber === 3 && p.activity === 'alighting')
        events.add('alight')
      if (p.activity === 'fromShuttle') {
        events.add('walk')
        break
      }
    }

    expect([...events]).toEqual(['board', 'stay', 'alight', 'walk'])
  }
})

it('从清晨连续运行，每辆校车都能抵达第二站，南部区段两侧的乘客能搭首班车', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(loadCampusModel())
  const sim = trafficController(actors)

  const buses = actors.flatMap((actor, i) =>
    actor.lineNumber ? [[i, actor.id] as const] : [],
  )

  const arrivals = new Set()
  const duration = 21 * 60

  const south = actors.flatMap((a, i) =>
    a.shuttleTrip?.origin &&
    a.shuttleTrip.destination &&
    a.shuttleTrip.road.stations?.some((s) => s.station?.id === 38)
      ? [[a, i] as const]
      : [],
  )

  const boardings = new Set(),
    alightings = new Set()

  for (
    let minute = 0;
    minute <= duration && (arrivals.size < buses.length || alightings.size < 2);
    minute++
  ) {
    const poses = sim.at(minute / 4, (6 + minute / 60) % 24)

    for (const [rider, i] of south) {
      const p = poses[i]

      if (p.carrier === rider.vehicleId) boardings.add(rider.vehicleId)
      if (p.activity === 'alighting') alightings.add(rider.vehicleId)
    }

    for (const [i, id] of buses)
      if (!poses[i].hidden && poses[i].atStopNumber === 2) arrivals.add(id)
  }

  expect(arrivals).toEqual(new Set(buses.map(([, id]) => id)))

  const southernBuses = new Set(south.map(([rider]) => rider.vehicleId))

  expect(southernBuses.size).toBe(2)
  expect(boardings).toEqual(southernBuses)
  expect(alightings).toEqual(southernBuses)

  // After every bus reaches its second stop, continue the same simulation to 03:00.
  // Its fixed steps still process traffic and the last trips during the night.
  const overnight = sim.at(duration / 4, 27)

  expect(buses.filter(([i]) => !overnight[i].hidden)).toEqual([])
}, 60000)

it('暂停从凌晨拨到同日上午即可选中四类道路车辆，校车乘客与车辆同步', async () => {
  const { trafficController, bodiesMeet } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const { motionFrames } =
    await import('@/components/cqupt-campus/sim/activities/motion-frames')

  const campus = loadCampusModel(),
    actors = makeTraffic(campus)

  const clock = motionFrames(trafficController(actors).at)

  clock.at(1, 10)

  const overnight = clock.at(1, 28)

  const size: Record<string, Footprint> = {
    shuttle: [5.75, 1.38],
    van: [2.65, 1.12],
    car: [2.2, 1.02],
    cycle: [0.96, 0.35],
    student: [0.31, 0.31],
  }

  const morning = clock.at(1, 34)

  const active = actors.flatMap((a, i) =>
    !morning[i].hidden && size[a.kind] ? [{ a, p: morning[i], i }] : [],
  )

  for (const kind of ['shuttle', 'van', 'car', 'cycle']) {
    expect(
      active.some(
        ({ a, i }) =>
          a.kind === kind &&
          overnight[i].hidden &&
          contains([morning[i].x, morning[i].y], campus.boundary),
      ),
    ).toBe(true)
  }

  for (const { a, p, i } of active) {
    if (!overnight[i].hidden || a.kind === 'student') continue

    const contact = active.find(
      (other) =>
        other.i !== i &&
        bodiesMeet(p, size[a.kind], other.p, size[other.a.kind]),
    )

    expect(contact?.a.id, a.id).toBeUndefined()
  }

  const riders = morning.filter((p) => p.carrier && p.activity === 'riding')

  expect(riders.length).toBeGreaterThan(0)
  for (const p of riders) {
    const bus = morning[actors.findIndex((a) => a.id === p.carrier)]

    expect(bus.hidden).toBeFalsy()
    expect([p.x, p.y]).toEqual([bus.x, bus.y])
  }

  const paused = clock.at(1, 34)

  expect(paused.map((p) => [p.x, p.y, p.hidden])).toEqual(
    morning.map((p) => [p.x, p.y, p.hidden]),
  )
}, 60000)
