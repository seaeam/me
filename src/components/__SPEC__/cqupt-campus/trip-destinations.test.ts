import { readFileSync } from 'node:fs'
import { beforeAll, expect, it } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import {
  contains,
  segmentDistance,
} from '@/components/cqupt-campus/kernel/footprint'
import {
  roadBodySizes,
  bodiesMeet,
} from '@/components/cqupt-campus/sim/traffic/traffic-bodies'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { placeName } from '@/components/cqupt-campus/data/landmarks'

const geo = (name: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

const campus = makeCampus(
  geo('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  geo('atlas'),
)

let actors: ReturnType<typeof makeTraffic>

beforeAll(() => {
  actors = makeTraffic(campus)
})

it('配送行程驶入具名楼宇旁的装卸区，停车后再驶回车道', () => {
  const vans = actors.filter((actor) => actor.kind === 'van')

  expect(vans.length).toBeGreaterThan(0)
  for (const van of vans) {
    const visited = new Set<string>()
    let last = van.pose(0)
    let destination = last.destination

    for (let t = 0.5; t < 1000; t += 0.5) {
      const p = van.pose(t)

      if (p.waiting && !last.waiting && !p.hidden) {
        const place = campus.buildings.find(
          (place) => p.venue === placeName(place, 'zh') + '装卸区',
        )

        expect(place, van.id + ' ' + p.venue).toBeDefined()
        expect(destination).toBe(p.venue)
        expect(p.speed).toBe(0)

        const [wall] = place!.rings

        expect(
          Math.min(
            ...wall
              .slice(1)
              .map((b, i) => segmentDistance(p.x, p.y, wall[i], b)),
          ),
        ).toBeLessThan(25)

        const roads = campus.roads.filter((r) =>
          ['service', 'residential', 'unclassified'].includes(r.use ?? ''),
        )

        expect(
          Math.min(
            ...roads.flatMap((r) =>
              r.points
                .slice(1)
                .map((b, i) => segmentDistance(p.x, p.y, r.points[i], b)),
            ),
          ),
        ).toBeGreaterThan(3.5)
        visited.add(p.venue!)
      }
      if (!p.waiting && !p.hidden) destination = p.destination

      last = p
    }

    expect(visited.size).toBeGreaterThanOrEqual(2)
  }
})

it('访客返程抵达另一处地图场所或本楼门前，往返都能指出目的地', () => {
  for (const actor of actors.filter((a) => a.visit)) {
    const visit = actor.visit!

    expect(visit.origin).not.toMatch(/步道[东西南北]端/)
    expect(visit.origin).toBeTruthy()
    if (visit.origin?.endsWith('门前')) {
      const start = actor.path!.at(0)

      expect(
        Math.hypot(start.x - visit.door[0], start.y - visit.door[1]),
      ).toBeLessThan(15)
      expect(visit.origin).toBe(placeName(visit.place, 'zh') + '门前')
    }
  }
})

it('缺少可达场所的孤立步道不生成无目的往返行人', () => {
  expect(
    makeTraffic({
      roads: [
        {
          kind: 'road',
          id: 'path',
          use: 'footway',
          points: [
            [0, 0],
            [60, 0],
          ],
        },
      ],
      buildings: [],
      fields: [],
      boundary: [],
    }),
  ).toEqual([])
})

it('每辆过境车沿本车道经过目的地标记后才退场', () => {
  for (const actor of actors.filter(
    (a) =>
      (a.kind === 'car' || a.kind === 'cycle') && !a.path?.stations?.length,
  )) {
    const start = actor.pose(actor.entryClock! + 0.01)
    const lane = start.road ?? actor.path!
    const along = start.destinationAlong

    expect(start.destination, actor.id).toBeTruthy()
    expect(along, actor.id).toBeGreaterThan(0)

    const atGate = lane.at(along!)
    const offMap = lane.at(lane.length)

    expect(contains([atGate.x, atGate.y], campus.boundary)).toBe(true)
    expect(contains([offMap.x, offMap.y], campus.boundary)).toBe(false)

    let closest = Infinity

    for (
      let t = actor.entryClock! + 0.01;
      t <= actor.entryClock! + lane.length;
      t += 0.4
    ) {
      const p = actor.pose(t)

      if (p.hidden) break

      closest = Math.min(closest, Math.hypot(p.x - atGate.x, p.y - atGate.y))
    }

    expect(closest, actor.id).toBeLessThan(1.3)
  }
})

it('乘客从上车站进车厢，跨过中间站，在自己的下车站走到站台', () => {
  const rider = actors.find((a) => {
    const trip = a.shuttleTrip

    return (
      trip?.origin &&
      trip.destination &&
      trip.destination.number > trip.origin.number + 1
    )
  })!

  const trip = rider.shuttleTrip!
  const on = trip.road.stations![trip.origin!.number - 1].station!
  const off = trip.road.stations![trip.destination!.number - 1].station!
  const seen = new Set<string>()

  for (let t = 0; t < 2500; t += 0.25) {
    const p = rider.pose(t)

    if (['boardingShuttle', 'riding', 'alighting'].includes(p.activity!)) {
      const station = p.activity === 'boardingShuttle' ? on : off

      expect(p.destination).toBe(station.name)
      expect(p.destinationEnglish).toBe(station.english)
      if (p.activity !== 'riding')
        expect(
          Math.hypot(p.x - station.center[0], p.y - station.center[1]),
        ).toBeLessThan(36)

      seen.add(p.activity!)
    }
  }

  expect(seen.size).toBe(3)
})

it('没有校界的局部地图上，骑行者实际停进两处具名场所的停车区', () => {
  const grounds = campus.fields.slice(0, 2).map((ground, i) => {
    const x = 35 + i * 60,
      y = 110 + i * 3

    return {
      ...ground,
      kind: 'sport' as const,
      id: 'court-' + i,
      use: 'practice',
      name: i ? '西球场' : '东球场',
      center: [x, y] as [number, number],
      box: { minX: x - 3, minY: y - 2, maxX: x + 3, maxY: y + 2 },
      rings: [
        [
          [x - 3, y - 2],
          [x + 3, y - 2],
          [x + 3, y + 2],
          [x - 3, y + 2],
          [x - 3, y - 2],
        ],
      ] as [number, number][][],
    }
  })

  const roads = Array.from({ length: 6 }, (_, i) => ({
    kind: 'road' as const,
    id: 'road-' + i,
    use: 'service',
    points: [
      [0, i * 20],
      [140, i * 20],
    ] as [number, number][],
  }))

  const cycle = makeTraffic({
    roads,
    buildings: [],
    fields: grounds,
    boundary: [],
  }).find((a) => a.kind === 'cycle')

  expect(cycle).toBeDefined()

  const seen = new Set<string>()
  let last = cycle!.pose(0)

  for (let t = 0.25; t <= 200; t += 0.25) {
    const p = cycle!.pose(t)

    if (p.waiting && !last.waiting) {
      expect(p.venue).toBe(last.destination)

      const ground = grounds.find((g) => p.venue === g.name + '自行车停放区')!

      expect(ground).toBeDefined()
      expect(
        Math.hypot(p.x - ground.center[0], p.y - ground.center[1]),
      ).toBeLessThan(25)
      expect(Math.abs(p.y - 100)).toBeGreaterThan(3.5)
      seen.add(ground.id)
    }

    last = p
  }

  expect(seen.size).toBe(2)
})

it('去室外球场的行人穿过边线，在目的地场地内停留', () => {
  const field = campus.fields.find((f) => f.name === '桂花篮球场')!

  const walker = actors.find(
    (a) =>
      a.kind === 'student' &&
      !a.visit &&
      [0, a.path!.length / 1.52].some(
        (t) => a.pose(t).destination === field.name,
      ),
  )!

  expect(walker).toBeDefined()

  for (let t = 0; t < 2 * walker.path!.length + 10; t += 0.2) {
    const p = walker.pose(t)

    if (!p.waiting || p.venue !== field.name) continue

    expect(contains([p.x, p.y], field.rings[0])).toBe(true)
    expect(p.speed).toBe(0)

    return
  }

  throw Error('学生未抵达球场')
})

it('有校内停车行程的小汽车驶入具名停车区，随后从该处驶出', () => {
  const car = actors.find((a) => a.kind === 'car' && a.path?.stations?.length)!

  expect(car).toBeDefined()

  let before = car.pose(0)

  for (let t = 0.25; t < 1200; t += 0.25) {
    const p = car.pose(t)

    if (p.activity === 'parkedCar' && !before.waiting) {
      expect(p.venue).toBe(before.destination)
      expect(p.venueEnglish).toBe(before.destinationEnglish)
      expect(p.venue).toMatch(/停车区$/)
      expect(p.speed).toBe(0)

      const site = p.atStation!.center

      expect(Math.hypot(site[0] - p.x, site[1] - p.y)).toBeLessThan(0.05)

      const leaving = car.pose(t + 25)

      expect(leaving.speed).toBeGreaterThan(0)
      expect(Math.hypot(leaving.x - p.x, leaving.y - p.y)).toBeGreaterThan(3)

      return
    }

    before = p
  }

  throw Error('未观察到校内停车')
})

it('真实地图每段出行都有具名目的地，保留过境车和校内停车行程', () => {
  const cars = actors.filter((a) => a.kind === 'car')

  expect(
    cars.filter((a) => a.path?.stations?.length).length,
  ).toBeGreaterThanOrEqual(cars.length / 2)

  const cyclists = actors.filter((a) => a.kind === 'cycle')

  expect(cyclists.some((a) => a.path?.closed)).toBe(true)
  expect(cyclists.some((a) => !a.path?.closed)).toBe(true)

  const destinations = new Map<string, string>()

  for (const a of actors.filter((a) =>
    ['cycle', 'car', 'van', 'rider', 'student', 'shuttle'].includes(a.kind),
  )) {
    for (let t = 0; t < 1250; t += 11.3) {
      const p = a.pose(t)

      if ((p.hidden && !p.carrier) || (!p.speed && p.activity !== 'waiting'))
        continue

      if (!p.destination) throw Error(a.id + ' ' + p.activity + ' 缺少目的地')

      destinations.set(
        p.destination,
        p.destinationEnglish ?? placeName({ name: p.destination }, 'en'),
      )
    }
  }

  for (const [zh, en] of destinations) {
    expect(zh).not.toMatch(
      /向[东西南北]出校园|步道[东西南北]端|^装卸点\s*\d|^校车站\s*\d/,
    )
    expect(en).toBeTruthy()
    expect(en).not.toMatch(/[\u3400-\u9fff]/)
  }
})

it('实际校园的骑行者在各自两处停车区停车，并从原位置出发', () => {
  const local = actors.filter((a) => a.kind === 'cycle' && a.path?.closed)

  expect(local.length).toBeGreaterThan(0)
  for (const bike of local) {
    const seen = new Set<string>()
    let last = bike.pose(0)

    for (let t = 0.25; t < 2500 && seen.size < 2; t += 0.25) {
      const p = bike.pose(t)

      if (p.waiting && !last.waiting) {
        const berth = bike.path!.stations!.find(
          (s) => s.station?.name === last.destination,
        )!.station!

        expect(p.venue).toBe(berth.name)
        expect(
          Math.hypot(p.x - berth.center[0], p.y - berth.center[1]),
        ).toBeLessThan(0.1)
        expect(bike.pose(t + 3).speed).toBe(0)

        const leaving = bike.pose(t + 10)

        expect(Math.hypot(leaving.x - p.x, leaving.y - p.y)).toBeGreaterThan(1)
        seen.add(berth.name)
      }

      last = p
    }

    expect(seen.size).toBe(2)
  }
})

it.each(['sumo-1', 'sumo-2'])(
  '%s 的三分钟停车需求不超过每一处物理车位的容量',
  (seed) => {
    const map = makeCampus(
      geo('campus'),
      readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
      geo('atlas'),
      seed,
    )

    const cars = makeTraffic(map).filter((a) => a.kind === 'car')
    const sizes = roadBodySizes.car

    const visits: {
      pose: ReturnType<(typeof cars)[number]['pose']>
      seconds: number
    }[] = []

    for (const car of cars) {
      let previous = car.pose(34.5)

      for (let t = 35; t < 215; t += 0.5) {
        const p = car.pose(t)

        if (p.activity === 'parkedCar' && previous.activity !== 'parkedCar') {
          let v = visits.find(({ pose }) => bodiesMeet(pose, sizes, p, sizes))

          if (!v) {
            v = { pose: p, seconds: 0 }
            visits.push(v)
          }

          v.seconds += 18
        }

        previous = p
      }
    }

    const hospital = visits.filter((v) => v.pose.venue === '校医院停车区')

    expect(hospital.length).toBeGreaterThan(0)
    for (const v of visits)
      expect(v.seconds, v.pose.venue ?? '').toBeLessThanOrEqual(180)
  },
)
