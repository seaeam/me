import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import type {
  Road,
  ShuttleStation,
} from '@/components/cqupt-campus/sim/traffic/traffic-types'
import type { Footprint } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { simulationStartHour } from '@/components/cqupt-campus/sim/teaching-day'
import { shuttleDwell } from '@/components/cqupt-campus/sim/traffic/shuttle-stop'

const geo = (name: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

function model() {
  return makeCampus(
    geo('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    geo('atlas'),
  )
}

it('四条线路共用二十处公开站位，二号线按原有十七站排序', () => {
  const campus = model()

  expect(campus.shuttleLines?.map((line) => line.length)).toEqual([9, 17, 8, 6])

  const stations = new Set(campus.shuttleLines.flat())

  expect(stations.size).toBe(20)

  const [first, second, third, fourth] = campus.shuttleLines
  const gate = first[1]

  expect(gate.name).toBe('腾飞门')
  expect([second[8], third[1], fourth[5]]).toEqual([gate, gate, gate])
  expect(second[0].name).toBe('综合实验楼')
  expect(second.at(-1)!.name).toBe('物业管理中心')

  const landmark = requiredFixture(
    campus.monuments.find((m) => m.name === gate.name),
  )

  expect(
    Math.hypot(...gate.center.map((n, i) => n - landmark.center[i])),
  ).toBeLessThan(20)
})

it('四条线路的两端各有发车，两个方向独立停靠并按公开站序运行', () => {
  const campus = model()
  const fleet = makeTraffic(campus).filter((a) => a.kind === 'shuttle')

  for (const number of [1, 2, 3, 4]) {
    const primary = requiredFixture(
      campus.shuttleSections.find(
        (s) => s.lineNumber === number && !s.sharedGate,
      ),
    )

    const pair = fleet.filter((bus) => bus.stations === primary.stations)

    expect(pair).toHaveLength(2)

    const starts = pair.map((bus) => bus.pose(bus.entryClock!))

    expect(starts.map((p) => p.inbound).sort()).toEqual([false, true])
    expect(starts.map((p) => p.nextStation!.id)).toEqual([
      pair[0].stations![0].id,
      pair[1].stations!.at(-1)!.id,
    ])
    expect(
      Math.hypot(starts[0].x - starts[1].x, starts[0].y - starts[1].y),
    ).toBeGreaterThan(40)
  }

  for (const bus of fleet) {
    const order = campus.shuttleLines[bus.lineNumber! - 1]
    const served: ShuttleStation[][] = [[], []]
    let previous

    for (let t = bus.entryClock; t! < bus.entryClock! + 850; t! += 0.5) {
      const p = bus.pose(t!)

      if (p.atStopNumber && !previous?.atStopNumber) {
        const last = served[+p.inbound!]

        const station = requiredFixture(
          order.find((s) => s.id === p.atStation?.id),
        )

        expect(station).toBeDefined()
        expect(
          Math.hypot(p.x - station.center[0], p.y - station.center[1]),
        ).toBeLessThan(33)
        if (previous) expect(previous.nextStation).toBe(station)
        if (!last.includes(station)) last.push(station)
      }

      previous = p
    }

    expect(served[0].length).toBeGreaterThanOrEqual(2)
    expect(served[1]).toEqual([...served[0]].reverse())
    for (const [i, st] of served[0].entries())
      expect(st).toBe(order[order.indexOf(served[0][0]) + i])
  }
})

it('每一侧的站台、上下车门口与接续人行道都留出行人肩宽', () => {
  const campus = model()
  const riders = makeTraffic(campus).filter((a) => a.shuttleTrip)
  const checked = new Set()

  for (const rider of riders) {
    const trip = rider.shuttleTrip

    for (const platform of [trip!.origin, trip!.destination].filter(Boolean)) {
      for (const path of [platform!.footway, platform!.route]) {
        if (checked.has(path)) continue

        checked.add(path)
        for (
          let distance = 0;
          distance <= path.length + 0.25;
          distance += 0.25
        ) {
          const p = path.at(Math.min(path.length, distance))

          if (!rider.clearSidewalk!(p.x, p.y))
            throw Error(rider.id + ' 的步行路线穿过建筑，里程 ' + distance)
        }
      }
    }
  }

  expect(checked.size).toBeGreaterThan(0)
})

it('三号线在南部校区双向接送乘客，从不同道路进出校园', () => {
  const campus = model()
  const actors = makeTraffic(campus)

  const fleet = actors.filter(
    (a) => a.lineNumber === 3 && a.stations!.some((s) => s.id === 38),
  )

  expect(fleet).toHaveLength(2)
  for (const bus of fleet) {
    const pose = bus.pose(bus.entryClock!)
    const order = pose.inbound ? [22, 38] : [38, 22]
    const lane = pose.road

    expect(lane!.stations!.map((s) => s.station!.id)).toEqual(order)

    const from = lane!.at(0),
      to = lane!.at(lane!.length)

    for (const p of [from, to])
      expect(contains([p.x, p.y], campus.boundary)).toBe(false)

    expect(Math.hypot(from.x - to.x, from.y - to.y)).toBeGreaterThan(100)
    for (const direction of bus.boardingStops!)
      expect([...direction.keys()].sort()).toEqual([22, 38])

    expect(
      actors.some(
        (a) =>
          a.vehicleId === bus.id &&
          a.shuttleTrip?.origin &&
          a.shuttleTrip.destination,
      ),
    ).toBe(true)
  }
})

it('四条线路的双向候车标记落在该方向乘客实际等候前门的位置', () => {
  const actors = makeTraffic(model())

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

it('二号线在三四教和逸夫楼门前也有真实的上车与下车行程', () => {
  const actors = makeTraffic(model())
  const bus = requiredFixture(actors.find((a) => a.lineNumber === 2))
  const riders = actors.filter((p) => p.vehicleId === bus.id)
  const roads = new Set(riders.map((p) => p.shuttleTrip!.road))

  for (const road of roads) {
    const middle = requiredFixture(
      road.stations!.find((s) => s.station!.name === '三四教/逸夫楼'),
    )

    const trips = riders
      .map((p) => p.shuttleTrip)
      .filter((t) => t!.road === road)

    expect(trips.some((t) => t!.origin?.number === middle.number)).toBe(true)
    expect(trips.some((t) => t!.destination?.number === middle.number)).toBe(
      true,
    )
  }
})

it('二号线双向的跨站乘客在首站上车，中间站继续乘坐，末站走下后门', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model())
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

it('上午十点进入校园时四条线路均已开班，初次打开也能跟随一号线', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const campus = model()
  const actors = makeTraffic(campus)
  const initial = trafficController(actors).at(0, 10)
  const morning = actors.filter((a, i) => a.lineNumber && !initial[i].hidden)

  for (const section of campus.shuttleSections) {
    const directions = morning
      .filter((bus) => bus.stations === section.stations)
      .map((bus) => initial[actors.indexOf(bus)].inbound)
      .sort()

    expect(directions).toEqual(section.sharedGate ? [false] : [false, true])
  }
})

it('从清晨连续运行，每辆校车都能抵达第二站，南部区段两侧的乘客能搭首班车', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model())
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

  const campus = model(),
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

it('清晨从同一端出发的校车按各自的发班时刻进场', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model()).filter((a) => a.lineNumber)
  const sim = trafficController(actors)
  const departed = new Map<CampusActor, number>()

  const start = 7.45

  const last =
    (simulationStartHour - start) * 15 +
    Math.max(...actors.map((a) => a.entryClock!))

  sim.at(0, start)
  for (let i = 1; i * 0.15 < last + shuttleDwell + 3; i++) {
    const t = i * 0.15,
      hour = start + t / 15,
      poses = sim.at(t, hour)

    for (const [j, bus] of actors.entries()) {
      if (poses[j].hidden || departed.has(bus)) continue

      expect(hour, bus.id).toBeGreaterThanOrEqual(
        simulationStartHour + bus.entryClock! / 15 - 1e-8,
      )
      departed.set(bus, t)
    }
  }

  expect(departed.size).toBe(actors.length)
})

it('各站前门的候车人站在所有行驶方向的校车车身范围外', async () => {
  const { bodiesMeet } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model())

  const points = new Map<
    string,
    { waiting: ReturnType<Road['at']>; station: ShuttleStation }
  >()

  const lanes = new Set<Road>()

  for (const { shuttleTrip: trip } of actors) {
    if (!trip) continue

    lanes.add(trip.road)
    if (trip.origin) {
      const waiting = trip.origin.route.at(0)

      const station = requiredFixture(
        trip.road.stations![trip.origin.number - 1].station,
      )

      points.set(waiting.x + ',' + waiting.y, { waiting, station })
    }
  }

  for (const road of lanes) {
    for (let d = 0; d < road.length; d += 0.25) {
      const bus = road.at(d)

      for (const { waiting, station } of points.values()) {
        if (bodiesMeet(bus, [5.75, 1.38], waiting, [0.31, 0.31]))
          throw Error(station.name + '的候车处与行驶中的车身相交')
      }
    }
  }
})

it.each([
  [1, ['三四教/逸夫楼', '留学生楼']],
  [2, ['北校门路口', '国际学院']],
])('%i 号线从北校门出发，次日返程按相反站序接送乘客', async (number, names) => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model())

  const bus = requiredFixture(
    actors.find(
      (a) => a.lineNumber === number && a.stations!.at(-1)!.name === names[1],
    ),
  )

  expect(bus).toBeDefined()

  const riders = actors.filter((a) => a.vehicleId === bus.id)
  const sim = trafficController([bus, ...riders])
  const visits: string[][] = [[], []]
  const alightings = [false, false]
  let previous

  for (let tick = 0; tick <= 2 * 360 * 4; tick++) {
    const time = tick / 4,
      civil = 6 + time / 15

    const [vehicle, ...people] = sim.at(time, civil)

    if (civil % 24 < 5) expect(vehicle.hidden).toBe(true)
    if (
      vehicle.atStation &&
      !vehicle.hidden &&
      vehicle.atStation !== previous
    ) {
      visits[Number(vehicle.inbound)].push(vehicle.atStation.name)
    }
    if (people.some((p) => p.activity === 'alighting'))
      alightings[Number(vehicle.inbound)] = true

    previous = vehicle.atStation
  }

  expect(visits).toEqual([names, [...names].reverse()])
  expect(alightings).toEqual([true, true])
  for (const inbound of [false, true]) {
    const order = inbound ? [...bus.stations!].reverse() : bus.stations

    const trips = riders
      .map((a) => a.shuttleTrip)
      .filter((t) => t!.road.stations![0].station === order![0])

    for (const [i, station] of order!.entries()) {
      expect(bus.boardingStops![Number(inbound)].has(station.id)).toBe(true)
      expect(trips.some((t) => t!.origin?.number === i + 1)).toBe(true)
      expect(trips.some((t) => t!.destination?.number === i + 1)).toBe(true)
    }
  }
})

it('共用入口的长区段先发车，预留通过沿途人行路口的时间', () => {
  const buses = makeTraffic(model()).filter((a) => a.lineNumber)

  const shared = buses.flatMap((long) => {
    const gate = long.path!.at(0)

    return buses
      .filter((short) => {
        const p = short.path!.at(0)

        return (
          short.path!.length < long.path!.length * 0.65 &&
          Math.hypot(p.x - gate.x, p.y - gate.y) < 3
        )
      })
      .map((short) => [long, short])
  })

  expect(shared.length).toBeGreaterThan(0)
  for (const [long, short] of shared)
    expect(long.entryClock).toBeLessThan(short.entryClock!)
})

it('一号线首站有独立排队的学生先后上车，发车时与跨站乘客同乘', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model())
  const bus = requiredFixture(actors.find((actor) => actor.lineNumber === 1))
  const riders = actors.filter((a) => a.vehicleId === bus.id)
  const road = bus.path

  const first = requiredFixture(
    riders.find(
      (a) =>
        a.shuttleTrip!.road === road && a.shuttleTrip!.origin?.number === 1,
    ),
  )

  const start = first.shuttleTrip!.origin!.arrival + bus.entryClock! - 2

  const travellers = [bus, ...riders].map((a) => ({
    ...a,
    pose: (t: number) => a.pose(start + t),
  }))

  const sim = trafficController(travellers)
  const waiting = new Set()
  const boarded = new Set()
  let afterStop = 0

  for (let tick = 0; tick < 650; tick++) {
    const [vehicle, ...people] = sim.at(tick / 20, 10)

    for (const [i, p] of people.entries()) {
      if (
        p.activity === 'waiting' &&
        riders[i].shuttleTrip!.origin?.number === 1 &&
        riders[i].shuttleTrip!.road === road
      )
        waiting.add(i)
      if (waiting.has(i) && p.carrier === bus.id) boarded.add(i)
    }

    if (boarded.size && vehicle.speed > 0 && !vehicle.atStopNumber) {
      afterStop = people.filter((p) => p.carrier === bus.id).length
      break
    }
  }

  expect(boarded.size).toBeGreaterThanOrEqual(2)
  expect(afterStop).toBeGreaterThan(boarded.size)
})

it('工作日高峰的多条线路载有十人以上，周末同一时间乘客较少', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model()).filter((a) => a.lineNumber || a.vehicleId)

  function loads(civil: number) {
    const poses = trafficController(actors).at(0, civil)

    return actors.flatMap((a, i) =>
      a.lineNumber && !poses[i].hidden
        ? [
            poses.reduce(
              (n, p) => n + (p.carrier === a.id ? (p.partySize ?? 1) : 0),
              0,
            ),
          ]
        : [],
    )
  }

  const weekday = loads(10)
  const weekend = loads(34)

  expect(weekday.filter((n) => n >= 10).length).toBeGreaterThan(
    weekday.length / 2,
  )
  expect(Math.max(...weekday)).toBeLessThanOrEqual(24)
  expect(Math.min(...weekday)).toBeGreaterThan(Math.min(...weekend))
  expect(loads(10 + 7 * 24)).not.toEqual(weekday)
  expect(loads(10)).toEqual(weekday)
})

it('中间站的第二位候车者按日期出行，到站后有自己排队的位置', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model())
  const bus = requiredFixture(actors.find((a) => a.lineNumber === 2))

  const queue = actors.filter(
    (a) =>
      a.vehicleId === bus.id &&
      a.shuttleTrip?.road === bus.path &&
      a.shuttleTrip!.origin?.number === 2,
  )

  expect(queue).toHaveLength(2)

  const [first, extra] = queue
  const at = (a: CampusActor) => a.shuttleTrip!.origin!.route.at(0)
  const [p, q] = queue.map(at)

  expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.8)

  const start = first.shuttleTrip!.origin!.arrival + bus.entryClock! - 1

  const travellers = [bus, extra].map((a) => ({
    ...a,
    pose: (t: number) => a.pose(start + t),
  }))

  const boards = (day: number) =>
    !trafficController(travellers).at(0, 10 + day * 24)[1].hidden

  const days = Array.from({ length: 14 }, (_, i) => boards(i))

  expect(new Set(days)).toEqual(new Set([true, false]))
  expect(days).toEqual(days.map((_, i) => boards(i)))
})

it('同车首班按日错开发车，仍在公布运营时段内进场', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const actors = makeTraffic(model())
  const bus = requiredFixture(actors.find((a) => a.lineNumber === 1))
  const base = simulationStartHour + bus.entryClock! / 15

  function departure(day: number) {
    const sim = trafficController([bus])
    const start = day * 24 + base - 0.1

    sim.at(0, start)
    for (let tick = 1; tick < 100; tick++) {
      const t = tick * 0.05

      if (!sim.at(t, start + t / 15)[0].hidden) return (start % 24) + t / 15
    }

    throw new Error('首班车没有进场')
  }

  const shifts = [0, 1, 3, 7].map(departure)

  expect(new Set(shifts.map((hour) => hour.toFixed(3))).size).toBeGreaterThan(2)
  expect(Math.min(...shifts)).toBeGreaterThanOrEqual(base)
  expect(Math.max(...shifts)).toBeLessThan(base + 0.15)
  expect(departure(7)).toBe(shifts[3])
})

it.each(['car', 'van', 'cycle'])(
  '%s 在同一段车道上按日期和驾驶者改变巡航速度，位置与报速一致',
  async (kind) => {
    const { trafficController } =
      await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

    const actors = makeTraffic(model()).filter(
      (a) => a.kind === kind && (kind !== 'car' || a.service!.rank < 0.14),
    )

    function drive(day: number, vehicle: CampusActor) {
      const cruise = vehicle.cruise
      let start = 0

      while (
        start < 300 &&
        ![0, 1, 2].every((dt) => {
          const p = vehicle.pose(start + dt)

          return (
            (p.secondsToExit ?? p.secondsToDestination)! < 105 &&
            Math.abs(p.speed - cruise!) < 1e-6
          )
        })
      )
        start++

      expect(start).toBeLessThan(300)

      const sim = trafficController([
        { ...vehicle, pose: (t) => vehicle.pose(start + t) },
      ])

      let [last] = sim.at(0, 10 + 24 * day)

      expect(last.hidden).toBeFalsy()
      for (let tick = 1; tick <= 30; tick++) {
        const time = tick / 20
        const [p] = sim.at(time, 10 + 24 * day + time / 15)

        expect(p.speed).toBeLessThanOrEqual(cruise!)
        expect(p.speed).toBeGreaterThan(cruise! * 0.8)
        expect(p.speed - last.speed).toBeGreaterThanOrEqual(-2.5 / 20 - 1e-8)
        expect(p.distance! - last.distance!).toBeCloseTo(
          (last.speed + p.speed) / 40,
          7,
        )
        last = p
      }

      return last.speed / cruise!
    }

    expect(drive(0, actors[0])).not.toBe(drive(7, actors[0]))
    expect(drive(0, actors[0])).not.toBe(drive(0, actors[1]))
    expect(drive(0, actors[0])).toBe(drive(0, actors[0]))
  },
)
