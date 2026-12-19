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
import { motionFrames } from '@/components/cqupt-campus/sim/activities/motion-frames'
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

it('车门开启和关闭在相邻物理步之间随画面连续移动', () => {
  for (const offset of [0, shuttleDwell - 0.3]) {
    const frames = motionFrames((t) => [
      { x: 0, y: 0, h: 0, speed: 0, atStopNumber: 1, atStop: offset + t },
    ])

    frames.at(0)
    for (const t of [0.06, 0.07, 0.08, 0.09]) {
      const [bus] = frames.at(t)

      expect(doorOpening(bus.atStop)).toBeCloseTo(
        doorOpening(offset + t - 0.05),
        8,
      )
    }
  }
})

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

it('实际乘客到达敞开的门槛才登车，计入车内后才解除对前门的占用', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find((a) => a.shuttleTrip!.origin && a.shuttleTrip!.destination),
  )

  const sim = trafficController([bus, rider])
  let last

  for (let n = 0; n < 1000; n++) {
    const [b, p] = sim.at(n * 0.05, 10)

    if (p.carrier && last?.activity === 'boardingShuttle') {
      expect(b.speed).toBe(0)
      expect(
        (last.y - b.y) * Math.cos(b.h) - (last.x - b.x) * Math.sin(b.h),
      ).toBeLessThan(1.4)
      expect(last.altitude).toBeGreaterThan(0.36)

      return
    }

    last = p
  }

  throw new Error('乘客未经过车门上车')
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

it.each([true, false])(
  '延长停站时先下后上，前门已在等候的乘客都能上车（先处理候车者 %s）',
  (frontFirst) => {
    const { bus, riders } = service()
    const off = requiredFixture(riders.find((a) => !a.shuttleTrip!.origin))

    const on = requiredFixture(
      riders.find(
        (a) =>
          a.shuttleTrip!.origin?.number ===
          off.shuttleTrip!.destination!.number,
      ),
    )

    const stop = off.shuttleTrip!.destination
    const door = stop!.route.at(0)
    let blocked = true

    const barrier = {
      ...actorLabels,
      id: 'waiting-by-platform',
      kind: 'student',
      pose: () => ({
        ...door,
        y: door.y + 0.6,
        h: 0,
        speed: 0,
        hidden: !blocked,
        activity: 'resting',
      }),
    }

    const orders = frontFirst ? [on, off] : [off, on]
    const sim = trafficController([bus, ...orders, barrier])
    let arrived, leftRear, boarded, released

    for (let t = 0; t < 75; t += 0.05) {
      const [b, ...people] = sim.at(t, 10)

      const alighter = people[orders.indexOf(off)],
        boarder = people[orders.indexOf(on)]

      if (b.atStopNumber === stop!.number) arrived ??= t
      if (arrived === undefined) continue
      if (t > arrived + shuttleDwell + 1) blocked = false
      if (alighter.activity === 'alighting') {
        expect(boarder.carrier).toBeFalsy()
        leftRear ??= t
      }
      if (boarder.activity === 'boardingShuttle') {
        expect(alighter.activity).toBe('fromShuttle')
        expect(doorOpening(b.atStop)).toBe(1)
      }
      if (boarder.carrier) boarded ??= t
      if (b.atStopNumber !== stop!.number) {
        released = t
        break
      }
    }

    expect(leftRear).toBeGreaterThan(arrived! + shuttleDwell)
    expect(boarded).toBeGreaterThan(leftRear!)
    expect(released).toBeGreaterThan(boarded!)
  },
)

it('已下车的乘客从后门步行离站，校车驶出校界也会继续走完人行道', () => {
  const { bus, riders } = service()
  const sim = trafficController([bus, ...riders])
  let stillWalking = false

  for (let i = 0; i < 1500; i++) {
    const t = i / 10
    const [b, ...people] = sim.at(t, 10)

    if (!b.hidden) continue

    for (const [j, person] of people.entries()) {
      const expected = riders[j].pose(t)

      if (
        expected.activity !== 'fromShuttle' ||
        expected.x < 3 ||
        expected.x > 237
      )
        continue

      expect(person.hidden).toBeFalsy()
      expect(person.carrier).toBeFalsy()
      expect(person.activity).toBe('fromShuttle')
      stillWalking = true
    }
  }

  expect(stillWalking).toBe(true)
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

it.each([
  ['student', [0.31, 0.31], 0],
  ['van', [2.65, 1.12], Math.PI / 2],
] as const)(
  '乘客遇到停在步行路线上的 %s，绕过实际占地后回到人行道',
  (kind, size, turn) => {
    const { bus, riders } = service()

    const rider = requiredFixture(
      riders.find((actor) => actor.pose(0).activity === 'toShuttle'),
    )

    const start = rider.pose(0),
      ahead = start.route!.at(start.distance! + 2.5)

    const bystander = travellerFixture({
      actor: { id: 'obstacle', kind },
      pose: { ...ahead, h: ahead.h + turn, speed: 0 },
      size,
    })

    const vehicle = travellerFixture({
      actor: bus,
      clock: 0,
      pose: bus.pose(0),
      size: [5.75, 1.38],
    })

    const traveller = travellerFixture({ actor: rider, pose: start })

    const space = walkingSpace(
      [vehicle, traveller, bystander],
      [vehicle, bystander],
      new Map([[bus.id, vehicle]]),
      bodiesMeet,
    )

    space.board(0)
    for (let i = 0; i < 130; i++) {
      const before = requiredFixture(space.pose(traveller))

      space.board(0.1)

      const p = requiredFixture(space.pose(traveller))

      expect(Math.hypot(p.x - before.x, p.y - before.y)).toBeLessThan(0.18)
      expect(bodiesMeet(p, [0.31, 0.31], bystander.pose, size)).toBe(false)
      if (p.distance! > start.distance! + 5 && p.lateral === 0) break
    }

    expect(space.pose(traveller)!.distance).toBeGreaterThan(start.distance! + 5)
    expect(space.pose(traveller)!.lateral).toBeCloseTo(0, 4)
  },
)

it('末班车收班后，等车的人沿原来的人行道走回校门', () => {
  const { bus, riders } = service()
  const rider = requiredFixture(riders.find((a) => a.shuttleTrip!.origin))
  let t = 0

  while (t < 150 && rider.pose(t).activity !== 'waiting') t += 0.1
  expect(rider.pose(t).activity).toBe('waiting')

  const vehicle = travellerFixture({
    actor: bus,
    clock: t,
    pose: bus.pose(t),
    size: [5.75, 1.38],
  })

  const traveller = travellerFixture({ actor: rider, pose: rider.pose(t) })

  const space = walkingSpace(
    [vehicle, traveller],
    [vehicle],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)

  const atStop = requiredFixture(space.pose(traveller))

  vehicle.offDuty = true
  vehicle.pose = { ...vehicle.pose, hidden: true, activity: 'offDuty' }
  for (let n = 0; n < 20; n++) space.board(0.1)

  const leaving = requiredFixture(space.pose(traveller))

  expect(leaving.activity).toBe('fromShuttle')
  expect(
    Math.hypot(leaving.x - atStop.x, leaving.y - atStop.y),
  ).toBeGreaterThan(2)
  for (let n = 0; n < 2000 && !space.pose(traveller)!.hidden; n++)
    space.board(0.1)

  expect(space.pose(traveller)!.hidden).toBe(true)
  expect(space.pose(traveller)!.carrier).toBeFalsy()
  expect(space.pose(traveller)!.x).toBeLessThan(0)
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

it.each(['toShuttle', 'fromShuttle'])(
  '乘客沿人行道横过车道时，车辆在相遇前为 %s 预留通行空间',
  (activity) => {
    const path = {
      length: 12,
      at: (d: number) => ({ x: 0, y: -3 + d, h: Math.PI / 2 }),
    }

    const rider = travellerFixture({
      actor: {
        ...actorLabels,
        id: 'rider',
        kind: 'rider',
        vehicleId: 'bus',
        shuttleTrip: tripFixture(),
        pose: () => ({
          ...path.at(0),
          distance: 0,
          speed: 1.3,
          route: path,
          activity,
        }),
      },
    })

    const car = travellerFixture({
      actor: {
        ...actorLabels,
        kind: 'car',
        pose: (t: number) => ({ x: -6 + 4 * t, y: 0, h: 0, speed: 4 }),
      },
      clock: 0,
      size: [2.2, 1.02],
    })

    const bus = travellerFixture({ actor: { id: 'bus' }, pose: {}, clock: 0 })
    const space = walkingSpace([rider], [], new Map([['bus', bus]]), bodiesMeet)

    space.board(0)

    const next = car.actor.pose(0.05)

    expect(
      bodiesMeet(
        next,
        car.size,
        requiredFixture(space.pose(rider)),
        [0.31, 0.31],
      ),
    ).toBe(false)

    // Only the trajectory has arrived. The current pose has no speed reading.
    const { x, y, h } = car.pose
    const observed = { ...car, pose: { x, y, h } }

    expect(space.crossing(observed, next)?.actor).toBe(rider.actor)
  },
)

it('校车预判雨后返场的人会沿原路反向过街', () => {
  const path = {
    length: 12,
    at: (d: number) => ({ x: 0, y: d - 6, h: Math.PI / 2 }),
  }

  const runner = travellerFixture({ actor: { id: 'runner', kind: 'runner' } })
  const space = walkingSpace([runner], [], new Map(), bodiesMeet)

  space.place(0, {
    ...path.at(9),
    h: -Math.PI / 2,
    route: path,
    distance: 9,
    speed: 1.3,
    walkingHome: true,
    returning: true,
  })

  const shuttle = travellerFixture({
    actor: {
      ...actorLabels,
      kind: 'shuttle',
      pose: (t: number) => ({ x: -14 + 5 * t, y: 0, h: 0, speed: 5 }),
    },
    size: [5.75, 1.38],
    clock: 0,
  })

  const { x, y, h } = shuttle.pose
  const observed = { ...shuttle, pose: { x, y, h } }

  expect(space.crossing(observed, shuttle.actor.pose(0.05))?.actor).toBe(
    runner.actor,
  )
})

it('乘客在过街途中停下时，配送车提前留出车头前的过街空间', () => {
  const path = {
    length: 12,
    at: (d: number) => ({ x: 0, y: d - 6, h: Math.PI / 2 }),
  }

  const rider = travellerFixture({
    actor: {
      ...actorLabels,
      id: 'rider',
      kind: 'rider',
      vehicleId: 'bus',
      shuttleTrip: tripFixture(),
      pose: () => ({
        ...path.at(6),
        distance: 6,
        route: path,
        speed: 0,
        activity: 'toShuttle',
      }),
    },
  })

  const bus = travellerFixture({ actor: { id: 'bus' }, pose: {}, clock: 0 })
  const space = walkingSpace([rider], [], new Map([['bus', bus]]), bodiesMeet)

  const van = travellerFixture({
    actor: {
      ...actorLabels,
      kind: 'van',
      pose: (t: number) => ({ x: -10 + 4 * t, y: 0, h: 0, speed: 4 }),
    },
    clock: 0,
    size: [2.65, 1.12],
  })

  space.board(0)
  expect(space.crossing(van, van.actor.pose(0.05))?.actor).toBe(rider.actor)
})

it('校车得到发车许可但还在校门外等路口时，乘客随实际进场的车抵达', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find(
      (a) => !a.shuttleTrip!.origin && a.shuttleTrip!.road === bus.path,
    ),
  )

  const start = bus.pose(bus.entryClock!)

  const vehicle = travellerFixture({
    actor: bus,
    clock: requiredFixture(bus.entryClock),
    pose: { ...start, hidden: true },
    offDuty: true,
    size: [5.75, 1.38],
  })

  const traveller = travellerFixture({
    actor: rider,
    pose: rider.pose(bus.entryClock!),
  })

  const space = walkingSpace(
    [vehicle, traveller],
    [vehicle],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)
  vehicle.offDuty = false
  for (let tick = 0; tick < 4; tick++) {
    space.board(0.05)
    expect(space.pose(traveller)!.carrier).toBeFalsy()
  }

  vehicle.pose = start
  space.board(0.05)
  expect(space.pose(traveller)!.carrier).toBe(bus.id)
})

it('国际学院站的乘客从较近一侧往返北校门，不随校车绕行整个街区', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const geo = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    geo('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    geo('atlas'),
  )

  const paths = new Set()

  const north = campus.shuttleLines
    .flat()
    .find((s) => s.name === '北校门路口')!.center

  for (const { shuttleTrip: trip } of makeTraffic(campus)) {
    if (!trip) continue

    for (const [stop, boarding] of [
      [trip.origin, true],
      [trip.destination, false],
    ] as const) {
      if (
        !stop ||
        trip.road.stations?.[stop.number - 1]?.station?.name !== '国际学院'
      )
        continue

      const path = stop.footway
      const kerb = path.at(boarding ? path.length : 0)
      const door = stop.route.at(boarding ? 0 : stop.route.length)
      const gate = path.at(boarding ? 0 : path.length)

      expect(Math.hypot(kerb.x - door.x, kerb.y - door.y)).toBeLessThan(0.01)
      expect(Math.hypot(gate.x - north[0], gate.y - north[1])).toBeLessThan(40)
      expect(path.length).toBeLessThan(260)
      paths.add(path)
    }
  }

  expect(paths.size).toBeGreaterThanOrEqual(4)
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

it('乘客去站台时指向候车点，正常离站或收班折返时指向实际校门', () => {
  const { bus, riders } = service()

  const rider = requiredFixture(
    riders.find((a) => a.shuttleTrip!.origin && a.shuttleTrip!.destination),
  )

  const trip = rider.shuttleTrip
  const poses = new Map<string, CampusPose>()

  for (let t = 0; t < 500; t += 0.5) {
    const p = rider.pose(t)

    if (['toShuttle', 'fromShuttle'].includes(p.activity!))
      poses.set(p.activity!, p)
  }

  const toward = requiredFixture(poses.get('toShuttle'))

  expect(toward.destination).toBe('校车站 ' + trip!.origin!.number)
  expect(toward.destinationEnglish).toBe('Shuttle stop ' + trip!.origin!.number)

  function atGate(p: CampusPose | undefined | null) {
    if (!p?.route || p.destinationAlong == null)
      throw new Error('Missing walking route to the gate')

    expect(p.destination).toMatch(/^向[东西]出校园$/)

    const limit = p.route.at(p.destinationAlong)

    expect(Math.min(Math.abs(limit.x), Math.abs(limit.x - 240))).toBeLessThan(
      0.26,
    )
    expect(p.destinationAlong).toBeLessThan(p.route.length)
  }

  atGate(poses.get('fromShuttle'))

  let t = 0

  while (t < 500 && rider.pose(t).activity !== 'waiting') t += 0.25

  const vehicle = travellerFixture({
    actor: bus,
    clock: t,
    pose: bus.pose(t),
    size: [5.75, 1.38],
  })

  const traveller = travellerFixture({ actor: rider, pose: rider.pose(t) })

  const space = walkingSpace(
    [traveller],
    [],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)
  vehicle.offDuty = true
  space.board(0.05)
  atGate(space.pose(traveller))
})

it('刚走下车的乘客在路缘遇到等候的人，能侧身绕过后给后门腾位置', () => {
  const path = { length: 8, at: (d: number) => ({ x: d, y: 0, h: 0 }) }

  const rider = travellerFixture({
    actor: {
      ...actorLabels,
      id: 'rider',
      kind: 'rider',
      vehicleId: 'bus',
      shuttleTrip: tripFixture(),
      pose: () => ({
        ...path.at(0),
        speed: 1.3,
        distance: 0,
        route: path,
        activity: 'fromShuttle',
      }),
    },
  })

  const bus = travellerFixture({ actor: { id: 'bus' }, pose: {}, clock: 0 })

  const standing = travellerFixture({
    actor: { id: 'waiting', kind: 'student' },
    pose: { x: 0.67, y: 0, h: 0, speed: 0 },
    size: [0.31, 0.31],
  })

  const space = walkingSpace(
    [rider],
    [standing],
    new Map([['bus', bus]]),
    bodiesMeet,
  )

  space.board(0)

  let last = space.pose(rider),
    far = 0

  for (let n = 0; n < 85; n++) {
    space.board(0.1)

    const p = requiredFixture(space.pose(rider))

    if (p.hidden) break

    expect(bodiesMeet(p, [0.31, 0.31], standing.pose, standing.size)).toBe(
      false,
    )
    expect(Math.hypot(p.x - last!.x, p.y - last!.y)).toBeLessThan(0.17)
    far = Math.max(far, p.x)
    last = p
  }

  expect(far).toBeGreaterThan(3)
})

it('上一处避让留下的偏移被堵住时，行人能在原地换到另一侧再前进', () => {
  const path = { length: 12, at: (d: number) => ({ x: d, y: 0, h: 0 }) }

  const rider = travellerFixture({
    actor: {
      ...actorLabels,
      id: 'rider',
      kind: 'rider',
      vehicleId: 'bus',
      shuttleTrip: tripFixture(),
      clearSidewalk: (x: number, y: number) => y > -0.34,
      pose: () => ({
        x: 3,
        y: -0.25,
        h: 0,
        lateral: -0.25,
        speed: 1.3,
        distance: 3,
        route: path,
        activity: 'fromShuttle',
      }),
    },
  })

  const bus = travellerFixture({ actor: { id: 'bus' }, pose: {}, clock: 0 })

  const waiting = travellerFixture({
    actor: { id: 'waiting', kind: 'student' },
    pose: { x: 3.67, y: -0.1, h: 0, speed: 0 },
    size: [0.31, 0.31],
  })

  const space = walkingSpace(
    [rider],
    [waiting],
    new Map([['bus', bus]]),
    bodiesMeet,
  )

  space.board(0)

  let far = 0

  for (let n = 0; n < 90; n++) {
    space.board(0.1)

    const p = requiredFixture(space.pose(rider))

    if (p.hidden) break

    expect(bodiesMeet(p, [0.31, 0.31], waiting.pose, waiting.size)).toBe(false)
    far = Math.max(far, p.x)
  }

  expect(far).toBeGreaterThan(6)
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

it('后门外步道贴墙无法并行时，乘客先让迎面走来的学生通过', () => {
  const road = tripFixture().road

  const ramp = {
    length: 1.2,
    at: (d: number) => ({ x: 0, y: d + 1.2, h: Math.PI / 2 }),
  }

  const pavement = { length: 9, at: (d: number) => ({ x: d, y: 2.4, h: 0 }) }

  const bus = travellerFixture({
    actor: { id: 'bus' },
    pose: { road, h: 0, waiting: true, atStopNumber: 1, atStop: 4 },
  })

  const passenger: Rider = {
    actor: {
      pose: tripFixture().pose,
      id: 'r',
      clearSidewalk: (x: number, y: number) => y <= 2.5,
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
    !occupied || Math.hypot(p.x - 2.1, p.y - 2.4) > 0.5

  expect(
    movePassenger(passenger, bus, 0.1, 10, {
      clear,
      canBoard: () => true,
      besideStoppedVehicle: () => false,
      approaching: (p) => !clear(p),
    }).carrier,
  ).toBe('bus')
  occupied = false
  expect(
    movePassenger(passenger, bus, 0.1, 10, {
      clear,
      canBoard: () => true,
      besideStoppedVehicle: () => false,
      approaching: (p) => !clear(p),
    }).activity,
  ).toBe('alighting')
})

it('校门出口正中有人，已下车的乘客能沿旁边的空位跨过出口线', () => {
  const path = { length: 12, at: (x: number) => ({ x, y: 0, h: 0 }) }

  const rider = travellerFixture({
    actor: {
      ...actorLabels,
      kind: 'rider',
      id: 'r',
      vehicleId: 'bus',
      shuttleTrip: tripFixture(),
      pose: () => ({
        x: 10,
        y: 0.8,
        h: 0,
        lateral: 0.8,
        speed: 1.3,
        distance: 10,
        route: path,
        activity: 'fromShuttle',
      }),
    },
  })

  const bus = travellerFixture({ actor: { id: 'bus' }, pose: {}, clock: 0 })

  const waiting = travellerFixture({
    actor: { id: 'waiting', kind: 'student' },
    pose: { x: 12, y: 0, h: 0, speed: 0 },
    size: [0.31, 0.31],
  })

  const space = walkingSpace(
    [rider],
    [waiting],
    new Map([['bus', bus]]),
    bodiesMeet,
  )

  space.board(0)
  for (let i = 0; i < 60; i++) {
    space.board(0.1)

    const p = requiredFixture(space.pose(rider))

    if (p.hidden) return

    expect(bodiesMeet(p, [0.31, 0.31], waiting.pose, waiting.size)).toBe(false)
  }

  throw Error('乘客停在了校门中央')
})
