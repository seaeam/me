import { loadCampusModel } from './read-campus-geometry'
import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { requiredFixture } from './required-fixture'
import { occupies } from '@/components/cqupt-campus/kernel/clearance'
import { segmentDistance } from '@/components/cqupt-campus/kernel/footprint'
import { expect, it } from 'vitest'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { trafficController } from '@/components/cqupt-campus/sim/traffic/traffic-controller'
import { visitFixture } from './visit-fixture'

const { place } = visitFixture()

function hall(id: string, x: number): CampusBuilding {
  const ring: Coordinate[] = [
    [x, 12],
    [x + 22, 12],
    [x + 22, 36],
    [x, 36],
    [x, 12],
  ]

  return {
    ...place,
    name: id,
    id,
    center: [x + 11, 24],
    rings: [ring],
    box: { minX: x, maxX: x + 22, minY: 12, maxY: 36 },
  }
}

it('路上学生往返两个地图场所，目的地标在实际抵达的楼前', () => {
  const halls = [hall('第二教学楼', 12), hall('老图书馆', 95)]

  const actors = makeTraffic({
    roads: [
      {
        kind: 'road' as const,
        id: 'road',
        use: 'footway',
        points: [
          [0, 0],
          [140, 0],
        ],
      },
    ],
    fields: [],
    buildings: halls,
  })

  const student = requiredFixture(
    actors.find((a) => a.kind === 'student' && !a.visit),
  )

  expect(student).toBeDefined()

  let previous = student.path!.at(0)

  for (let d = 0.1; d < student.path!.length; d += 0.1) {
    const p = student.path!.at(d)
    const turn = p.h - previous.h

    expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeLessThan(
      0.45,
    )
    previous = p
  }

  const seen = new Set()

  for (let t = 0; t < 240; t++) {
    const p = student.pose(t)

    if (p.hidden) continue

    const name = p.waiting ? p.venue : p.destination
    const target = requiredFixture(halls.find((hall) => hall.name === name))

    expect(target, name ?? undefined).toBeDefined()

    const end = p.waiting
      ? p
      : student.path!.at(p.returning ? 0 : student.path!.length)

    expect(end.x).toBeGreaterThanOrEqual(target.box.minX - 2)
    expect(end.x).toBeLessThanOrEqual(target.box.maxX + 2)
    expect(target.box.minY - end.y).toBeGreaterThanOrEqual(0.5)
    expect(target.box.minY - end.y).toBeLessThanOrEqual(1.1)
    if (p.waiting) expect(p.activity).toBe('arrived')
    else expect(p.speed).toBeGreaterThan(0)

    seen.add(name)
  }

  expect(seen.size).toBe(2)
})

function campusStudents() {
  const campus = loadCampusModel()

  const students = makeTraffic(campus).filter((a) => a.kind === 'student')

  return { campus, students }
}

it('校车经过的双向车道内没有抄近道去楼前的斜向步行线', () => {
  const { campus, students } = campusStudents()

  const driving = campus.roads.filter((r) =>
    ['residential', 'service', 'unclassified', 'secondary'].includes(r.use!),
  )

  const approaches = students
    .filter((a) => !a.visit)
    .flatMap((a) => a.path?.approaches ?? [])

  expect(approaches.length).toBeGreaterThan(100)
  for (const [a, b] of approaches) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]))

    for (let i = 0; i <= n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n
      const y = a[1] + ((b[1] - a[1]) * i) / n

      for (const road of driving) {
        const radius = road.use === 'secondary' ? 4.5 : 2.5

        for (let j = 1; j < road.points.length; j++) {
          const dist = segmentDistance(x, y, road.points[j - 1], road.points[j])

          if (dist < radius - 1e-6)
            throw Error(
              '楼前步行线伸入车道 ' +
                road.id +
                '，距中心线 ' +
                dist.toFixed(2) +
                ' 米',
            )
        }
      }
    }
  }
})

it('楼前有可达门洞时，学生进门后停留，下一程从原室外步道恢复', () => {
  const halls = [hall('第二教学楼', 12), hall('老图书馆', 95)]

  const actors = makeTraffic({
    roads: [
      {
        kind: 'road' as const,
        id: 'road',
        use: 'footway',
        points: [
          [0, 0],
          [140, 0],
        ],
      },
    ],
    fields: [],
    buildings: halls,
  })

  const walker = requiredFixture(
    actors.find((a) => a.kind === 'student' && !a.visit),
  )

  const hallsWithDoor = new Set(
    actors.filter((a) => a.visit).map((a) => a.visit!.place.name),
  )

  const leg = walker.path!.length / 1.52
  let time = walker.entryClock! + leg - 5

  if (!hallsWithDoor.has(walker.pose(time).destination!)) time += leg + 0.6

  const target = requiredFixture(
    halls.find((a) => a.name === walker.pose(time).destination),
  )

  const door = actors.find((a) => a.visit?.place.name === target.name)!.visit

  const shifted = {
    ...walker,
    service: { rank: 0.5 },
    pose: (t: number) => walker.pose(time + t),
  }

  const sim = trafficController([shifted])

  let arrived = false,
    behindDoor = false,
    cameBack = false,
    arrival,
    last

  for (let tick = 0; tick < 1800; tick++) {
    const t = tick / 20
    // Keep the lesson in session long enough to observe the entire forecourt walk.
    const civil = t < 48 ? Math.min(10.85, 10 + t / 15) : 11.02
    const [p] = sim.at(t, civil)

    if (!arrived && !p.hidden && p.activity === 'arrived' && !p.indoor)
      arrival = p
    if (arrived && last?.hidden && !p.hidden) {
      if (!arrival) throw new Error('Missing forecourt arrival')

      expect(p.entrance).toBeFalsy()
      expect(p.indoor).toBeFalsy()
      expect(Math.hypot(p.x - arrival.x, p.y - arrival.y)).toBeLessThan(0.18)
    }
    if (occupiedLobby(p)) behindDoor = true
    if (last && !last.hidden && p.hidden) {
      expect(occupiedLobby(p)).toBe(true)
      arrived = true
    }
    if (
      arrived &&
      !p.hidden &&
      p.activity === 'walking' &&
      !occupies([p.x, p.y], target)
    )
      cameBack = true
    if (last && !p.hidden && !last.hidden)
      expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.12)

    last = p
  }

  function occupiedLobby(p: CampusPose) {
    return (
      occupies([p.x, p.y], target) &&
      Math.hypot(p.x - door!.door[0], p.y - door!.door[1]) < 1.8
    )
  }

  expect([behindDoor, arrived, cameBack]).toEqual([true, true, true])
})
