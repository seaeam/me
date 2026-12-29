import type {
  CampusActor,
  CampusPose,
} from '@/components/cqupt-campus/sim/traffic/actor-types'
import type { Heading } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import type { CampusRoad } from '@/components/cqupt-campus/kernel/model-types'
import type { Rider } from '@/components/cqupt-campus/sim/traffic/shuttle-passengers'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { actorLabels, travellerFixture, tripFixture } from './traffic-fixture'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import {
  bodiesMeet,
  trafficController,
} from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { walkingSpace } from '@/components/cqupt-campus/sim/traffic/walking-space'
import { movePassenger } from '@/components/cqupt-campus/sim/traffic/shuttle-passengers'
import {
  doorOpening,
  shuttleDwell,
} from '@/components/cqupt-campus/sim/traffic/shuttle-stop'

const road: CampusRoad = {
  kind: 'road',
  id: 'road',
  use: 'service',
  points: [
    [0, 0],
    [240, 0],
  ],
}

const boundary: Coordinate[] = [
  [0, -15],
  [240, -15],
  [240, 15],
  [0, 15],
  [0, -15],
]

function service() {
  const actors = makeTraffic({
    roads: [road],
    boundary,
    fields: [],
    buildings: [],
  })

  const bus = requiredFixture(actors.find((a) => a.kind === 'shuttle'))
  const riders = actors.filter((a) => a.vehicleId === bus.id)

  return { bus, riders }
}

it('路缘已有人候车，校车停稳后乘客从右侧走到前门才计入车内', () => {
  const { bus, riders } = service()
  let boarded = false

  for (const rider of riders) {
    let queued = false
    let walking = false
    let previous

    for (let t = 0; t <= 150; t += 0.1) {
      const p = rider.pose(t),
        b = bus.pose(t)

      if (!p.hidden && p.activity === 'waiting' && b.speed > 1) queued = true
      if (queued && p.activity === 'boardingShuttle') {
        expect(b.speed).toBe(0)
        expect(p.speed).toBeGreaterThan(0)
        expect(p.route).toBeTruthy()
        walking = true
      }
      if (walking && p.carrier && !previous?.carrier) {
        const dx = previous!.x - b.x,
          dy = previous!.y - b.y

        const ahead = dx * Math.cos(b.h) + dy * Math.sin(b.h)
        const right = dy * Math.cos(b.h) - dx * Math.sin(b.h)

        expect(ahead).toBeGreaterThan(3.4)
        expect(ahead).toBeLessThan(4.7)
        expect(right).toBeGreaterThan(1.1)
        expect(right).toBeLessThan(1.42)
        expect(p.carrier).toBe(bus.id)
        boarded = true
        break
      }

      previous = p
    }
  }

  expect(boarded).toBe(true)
})

it('后门被挡时车上乘客留在车内，前门候车者等下客完成', () => {
  const { bus, riders } = service()
  const alighter = requiredFixture(riders.find((a) => !a.shuttleTrip!.origin))

  const boarder = requiredFixture(
    riders.find((a) => a.shuttleTrip!.origin && a.shuttleTrip!.destination),
  )

  const exitDoor = alighter.shuttleTrip!.destination!.route.at(0)

  const obstacle = {
    ...actorLabels,
    kind: 'student',
    id: 'at-rear-door',
    pose: () => ({
      ...exitDoor,
      y: exitDoor.y + 0.6,
      h: 0,
      speed: 0,
      activity: 'resting',
    }),
  }

  const sim = trafficController([bus, alighter, boarder, obstacle])
  let observed = false

  for (let i = 0; i < 800; i++) {
    const [b, off, on] = sim.at(i * 0.05, 10)

    if (b.atStopNumber !== 1 || b.atStop! < 4) continue

    expect(off.carrier).toBe(bus.id)
    expect(on.activity).toBe('waiting')
    observed = true
  }

  expect(observed).toBe(true)
})

it('末班车的后门临时被挡，收班后仍让到站乘客下车，再关门驶离', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find((a) => a.shuttleTrip!.origin && a.shuttleTrip!.destination),
  )

  const stop = rider.shuttleTrip!.destination
  const start = stop!.arrival + bus.entryClock! - 1

  const shift = (actor: CampusActor) => ({
    ...actor,
    pose: (t: number) => actor.pose(start + t),
  })

  const before = bus.pose(start)
  const startHour = 22 - (before.secondsToExit! + 3) / 15
  const door = stop!.route.at(0)
  const vehicle = rider.shuttleTrip!.road.at(before.roadAlong!)
  let blocked = true

  const obstacle = {
    ...actorLabels,
    kind: 'student',
    id: 'at-last-stop',
    pose: () => ({
      x: door.x - 0.6 * Math.sin(vehicle.h),
      y: door.y + 0.6 * Math.cos(vehicle.h),
      h: vehicle.h,
      activity: 'resting',
      speed: 0,
      hidden: !blocked,
    }),
  }

  const sim = trafficController([shift(bus), shift(rider), obstacle])
  let dwell, cleared, alighted, closed, departed

  for (let tick = 0; tick < 2200; tick++) {
    const time = tick * 0.05,
      civil = startHour + time / 15

    const [b, p] = sim.at(time, civil)

    dwell ??= b.atStopNumber === stop!.number ? time : undefined
    if (dwell === undefined) continue
    if (blocked && time > dwell + shuttleDwell + 1) {
      expect(b.atStopNumber).toBe(stop!.number)
      expect(b.speed).toBe(0)
      expect(doorOpening(b.atStop)).toBe(1)
      expect(p.carrier).toBe(bus.id)
      if (civil >= 22.02) {
        blocked = false
        cleared = time
      }
    }
    if (!blocked && p.activity === 'alighting') {
      expect(b.atStopNumber).toBe(stop!.number)
      expect(doorOpening(b.atStop)).toBe(1)
      alighted ??= time
    }
    if (
      alighted &&
      b.atStopNumber === stop!.number &&
      doorOpening(b.atStop) < 1
    )
      closed ??= time
    if (closed && b.hidden) {
      departed = time
      break
    }
  }

  expect(alighted).toBeGreaterThan(cleared!)
  expect(closed).toBeGreaterThan(alighted!)
  expect(departed).toBeGreaterThan(closed!)
})

it('班车在路口受阻时，尚未上车的行人照常走向站台', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find((actor) => actor.pose(0).activity === 'toShuttle'),
  )

  expect(rider).toBeDefined()

  const vehicle = travellerFixture({
    actor: bus,
    clock: 0,
    pose: bus.pose(0),
    size: [5.75, 1.38],
  })

  const traveller = travellerFixture({ actor: rider, pose: rider.pose(0) })

  const space = walkingSpace(
    [vehicle, traveller],
    [vehicle],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)

  const start = requiredFixture(space.pose(traveller))

  for (let i = 0; i < 10; i++) space.board(0.1)

  const end = requiredFixture(space.pose(traveller))

  expect(end.distance! - start.distance!).toBeCloseTo(1.3)
  expect(end.carrier).toBeFalsy()
})

it('从开班前连续播放，随首班车入校的乘客在第一站走下后门', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find(
      (a) =>
        !a.shuttleTrip!.origin &&
        a.shuttleTrip!.destination!.number === 1 &&
        a.shuttleTrip!.road === bus.path,
    ),
  )

  const sim = trafficController([bus, rider])
  let entered = false
  let alighted = false

  for (let n = 0; n <= 700; n++) {
    const t = n / 10
    const [vehicle, person] = sim.at(t, 7 + t / 15)

    if (vehicle.hidden) continue
    if (!entered) {
      expect(person.carrier).toBe(bus.id)
      expect([person.x, person.y]).toEqual([vehicle.x, vehicle.y])
      entered = true
    }
    if (person.activity === 'alighting') {
      expect(vehicle.atStopNumber).toBe(1)
      expect(doorOpening(vehicle.atStop)).toBe(1)
      alighted = true
    }
    if (person.activity === 'fromShuttle') break
  }

  expect(entered && alighted).toBe(true)
})

it('乘客还在校门时，赶不上的班次留在原处，下一班来得及才出发', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find((r) => r.shuttleTrip!.origin && r.shuttleTrip!.destination),
  )

  const vehicle = travellerFixture({
    actor: bus,
    clock: 0,
    offDuty: true,
    pose: bus.pose(0),
    size: [5.75, 1.38],
  })

  const traveller = travellerFixture({ actor: rider, pose: rider.pose(0) })

  const space = walkingSpace(
    [vehicle, traveller],
    [vehicle],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)
  expect(space.pose(traveller)!.hidden).toBe(true)

  function advanceUntil(matches: (pose: CampusPose) => boolean) {
    for (let n = 0; n < 5000; n++) {
      vehicle.clock += 0.25
      vehicle.pose = bus.pose(vehicle.clock)
      if (matches(rider.pose(vehicle.clock))) return
    }

    throw Error('未到达测试班次')
  }

  // A person starting at the gate would already be 15 seconds behind an
  // on-time walker, longer than the entire dwell at this stop.
  advanceUntil((p) => p.activity === 'toShuttle' && p.distance! > 1.3 * 15)
  vehicle.offDuty = false
  space.board(0.05)
  expect(space.pose(traveller)!.hidden).toBe(true)

  advanceUntil((p) => p.activity === 'riding')
  space.board(0.05)
  expect(space.pose(traveller)!.hidden).toBe(true)

  advanceUntil((p) => p.activity === 'toShuttle' && p.distance! < 1)
  space.board(0.05)
  expect(space.pose(traveller)).toMatchObject({
    activity: 'toShuttle',
    distance: 0,
  })
})

it('出门乘车前把下车后的步行也计入晚间到达时间', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find((a) => a.shuttleTrip!.origin && a.shuttleTrip!.destination),
  )

  let clock = 0

  while (clock < 1000) {
    const p = rider.pose(clock)

    if (p.activity === 'toShuttle' && p.distance! < 0.4) break

    clock += 0.25
  }
  expect(clock).toBeLessThan(1000)

  const arrival = rider.shuttleTrip!.exitWalk!.length / 1.3

  expect(arrival).toBeGreaterThan(15)

  // Find the actual scheduled alighting time, then leave only half the
  // necessary walking time before the end of ordinary walking trips.
  let alights = clock

  while (
    alights < clock + 300 &&
    rider.pose(alights).activity !== 'fromShuttle'
  )
    alights += 0.25
  expect(alights - clock).toBeLessThan(300)

  const late = 23 - (alights - clock + arrival / 2) / 15

  function departure(civil: number, seek = false) {
    const vehicle = travellerFixture({
      actor: bus,
      clock,
      pose: bus.pose(clock),
      offDuty: true,
    })

    const t = travellerFixture({ actor: rider, pose: rider.pose(clock) })

    const space = walkingSpace(
      [t],
      [],
      new Map([[bus.id, vehicle]]),
      bodiesMeet,
    )

    space.board(0)
    vehicle.offDuty = false
    space.board(0.1, seek, civil)

    return space.pose(t)
  }

  expect(departure(late, true)!.hidden).toBe(true)
  expect(departure(late)!.hidden).toBe(true)
  expect(departure(late - arrival / 15)!.activity).toBe('toShuttle')
})

it('前一位还在后门落脚处时，下一位乘客留在车上等通道清空', () => {
  const road = tripFixture().road
  const ramp = { length: 1.5, at: (d: number) => ({ x: d, y: 0, h: 0 }) }

  const pavement = {
    length: 8,
    at: (d: number) => ({ x: 1.5, y: d, h: Math.PI / 2 }),
  }

  const bus = travellerFixture({
    actor: { id: 'bus' },
    pose: { road, waiting: true, atStopNumber: 1, atStop: 4 },
  })

  const passenger: Rider = {
    actor: {
      pose: tripFixture().pose,
      id: 'second',
      shuttleTrip: tripFixture({
        road,
        destination: {
          number: 1,
          route: ramp,
          footway: pavement,
          gateWalk: pavement,
          second: false,
          arrival: 0,
        },
        exitWalk: pavement,
      }),
    },
    pose: {
      x: 0,
      y: 0,
      h: 0,
      speed: 0,
      activity: 'riding',
      route: null,
      carrier: 'bus',
    },
    passengerReady: true,
  }

  let occupied = true

  const clear = (p: Heading) =>
    !occupied || Math.hypot(p.x - 1.5, p.y - 0.05) > 0.6

  expect(
    movePassenger(passenger, bus, 0.1, 10, {
      clear,
      canBoard: () => true,
      besideStoppedVehicle: () => false,
    }).carrier,
  ).toBe('bus')
  occupied = false
  expect(
    movePassenger(passenger, bus, 0.1, 10, {
      clear,
      canBoard: () => true,
      besideStoppedVehicle: () => false,
    }).activity,
  ).toBe('alighting')
})
