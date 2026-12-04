import { expect, it } from 'vitest'
import { makeTraffic } from '../simulation'
import { bodiesMeet, trafficController } from '../traffic-controller'
import { walkingSpace } from '../walking-space'
import { motionFrames } from '../motion-frames'
import { doorOpening, shuttleDwell } from '../shuttle-stop'

const road = {
  use: 'service',
  points: [
    [0, 0],
    [240, 0],
  ],
}

const boundary = [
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

  const bus = actors.find((a) => a.kind === 'shuttle')
  const riders = actors.filter((a) => a.vehicleId === bus.id)

  return { bus, riders }
}

it('车门开启和关闭在相邻物理步之间随画面连续移动', () => {
  for (const offset of [0, shuttleDwell - 0.3]) {
    const frames = motionFrames((t) => [
      { x: 0, y: 0, h: 0, atStopNumber: 1, atStop: offset + t },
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
        const dx = previous.x - b.x,
          dy = previous.y - b.y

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

  const rider = riders.find(
    (a) => a.shuttleTrip.origin && a.shuttleTrip.destination,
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
  const alighter = riders.find((a) => !a.shuttleTrip.origin)

  const boarder = riders.find(
    (a) => a.shuttleTrip.origin && a.shuttleTrip.destination,
  )

  const exitDoor = alighter.shuttleTrip.destination.route.at(0)

  const obstacle = {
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

    if (b.atStopNumber !== 1 || b.atStop < 4) continue

    expect(off.carrier).toBe(bus.id)
    expect(on.activity).toBe('waiting')
    observed = true
  }

  expect(observed).toBe(true)
})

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

it('班车在路口受阻时，尚未上车的行人照常走向站台', () => {
  const { bus, riders } = service()
  const rider = riders.find((actor) => actor.pose(0).activity === 'toShuttle')

  expect(rider).toBeDefined()

  const vehicle = {
    actor: bus,
    clock: 0,
    pose: bus.pose(0),
    size: [5.75, 1.38],
  }

  const traveller = { actor: rider, pose: rider.pose(0) }

  const space = walkingSpace(
    [vehicle, traveller],
    [vehicle],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)

  const start = space.pose(traveller)

  for (let i = 0; i < 10; i++) space.board(0.1)

  const end = space.pose(traveller)

  expect(end.distance - start.distance).toBeCloseTo(1.3)
  expect(end.carrier).toBeFalsy()
})

it('乘客沿人行道遇到驻足行人时减速侧身通过，随后走回原来的路线', () => {
  const { bus, riders } = service()
  const rider = riders.find((actor) => actor.pose(0).activity === 'toShuttle')

  const start = rider.pose(0),
    ahead = start.route.at(start.distance + 2.5)

  const bystander = {
    actor: { id: 'walker', kind: 'student' },
    pose: { ...ahead, speed: 0 },
    size: [0.31, 0.31],
  }

  const vehicle = {
    actor: bus,
    clock: 0,
    pose: bus.pose(0),
    size: [5.75, 1.38],
  }

  const traveller = { actor: rider, pose: start }

  const space = walkingSpace(
    [vehicle, traveller, bystander],
    [vehicle, bystander],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)
  for (let i = 0; i < 70; i++) {
    const before = space.pose(traveller)

    space.board(0.1)

    const p = space.pose(traveller)

    expect(Math.hypot(p.x - before.x, p.y - before.y)).toBeLessThan(0.18)
    expect(bodiesMeet(p, bystander.size, bystander.pose, bystander.size)).toBe(
      false,
    )
  }

  expect(space.pose(traveller).distance).toBeGreaterThan(start.distance + 5)
})

it('末班车收班后，等车的人沿原来的人行道走回校门', () => {
  const { bus, riders } = service()
  const rider = riders.find((a) => a.shuttleTrip.origin)
  let t = 0

  while (t < 150 && rider.pose(t).activity !== 'waiting') t += 0.1
  expect(rider.pose(t).activity).toBe('waiting')

  const vehicle = {
    actor: bus,
    clock: t,
    pose: bus.pose(t),
    size: [5.75, 1.38],
  }

  const traveller = { actor: rider, pose: rider.pose(t) }

  const space = walkingSpace(
    [vehicle, traveller],
    [vehicle],
    new Map([[bus.id, vehicle]]),
    bodiesMeet,
  )

  space.board(0)

  const atStop = space.pose(traveller)

  vehicle.offDuty = true
  vehicle.pose = { ...vehicle.pose, hidden: true, activity: 'offDuty' }
  for (let n = 0; n < 20; n++) space.board(0.1)

  const leaving = space.pose(traveller)

  expect(leaving.activity).toBe('fromShuttle')
  expect(
    Math.hypot(leaving.x - atStop.x, leaving.y - atStop.y),
  ).toBeGreaterThan(2)
  for (let n = 0; n < 2000 && !space.pose(traveller).hidden; n++)
    space.board(0.1)

  expect(space.pose(traveller).hidden).toBe(true)
  expect(space.pose(traveller).carrier).toBeFalsy()
  expect(space.pose(traveller).x).toBeLessThan(0)
})
