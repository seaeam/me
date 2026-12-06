import { readFileSync } from 'node:fs'
import { outdoorStudentSample } from '../campus-population'
import { makeCampus } from '../model'
import { occupies } from '../clearance'
import { segmentDistance } from '../footprint'
import { expect, it } from 'vitest'
import { makeTraffic } from '../simulation'
import { trafficController } from '../traffic-controller'
import { visitFixture } from './visit-fixture'

const { place } = visitFixture()

function hall(id, x) {
  const ring = [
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

  const student = actors.find((a) => a.kind === 'student' && !a.visit)

  expect(student).toBeDefined()

  let previous = student.path.at(0)

  for (let d = 0.1; d < student.path.length; d += 0.1) {
    const p = student.path.at(d)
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
    const target = halls.find((hall) => hall.name === name)

    expect(target, name).toBeDefined()

    const end = p.waiting
      ? p
      : student.path.at(p.returning ? 0 : student.path.length)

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

it('进楼访客离开时沿原路走回另一座楼的门前', () => {
  const a = hall('第二教学楼', 12)
  const b = hall('老图书馆', 95)

  const actors = makeTraffic({
    roads: [
      {
        use: 'footway',
        points: [
          [0, 0],
          [140, 0],
        ],
      },
    ],
    fields: [],
    buildings: [a, b],
  })

  const visitor = actors.find((actor) => actor.visit)
  const origin = visitor.visit.place.id === a.id ? b : a

  const returning = Array.from({ length: 250 }, (_, t) => visitor.pose(t)).find(
    (p) => p.returning && !p.waiting && !p.indoor,
  )

  expect(returning.destination).toBe(origin.name)

  const arrived = Array.from({ length: 250 }, (_, t) => visitor.pose(t)).find(
    (p) => p.waiting && !p.indoor,
  )

  expect(arrived.activity).toBe('arrived')
  expect(arrived.venue).toBe(origin.name)

  const p = visitor.path.at(0)

  expect(p.x).toBeGreaterThanOrEqual(origin.box.minX - 2)
  expect(p.x).toBeLessThanOrEqual(origin.box.maxX + 2)
  expect(origin.box.minY - p.y).toBeCloseTo(1)
})

function campusStudents() {
  const geo = (name) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    geo('campus'),
    readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
    geo('atlas'),
  )

  const students = makeTraffic(campus).filter((a) => a.kind === 'student')

  return { campus, students }
}

it('实际校园的室外学生样本按校方人数基数分配到具名场所', () => {
  const { campus, students } = campusStudents()

  expect(students.length).toBe(outdoorStudentSample)

  const places = new Set(
    [...campus.buildings, ...campus.fields].map((p) => p.name),
  )

  for (const walker of students.filter((a) => !a.visit)) {
    const first = walker.pose(0)

    expect(places.has(first.destination ?? first.venue)).toBe(true)
  }
})

it('59 栋和宁静苑 9 舍之间的两条路线在弯道汇合，两人连续绕过对方', () => {
  const { students } = campusStudents()

  const walkers = [
    ['student-496', 15.698, 1],
    ['student-498', 15.218, -1],
  ].map(([id, atBend, direction]) => {
    const walker = students.find((a) => a.id === id)

    return {
      id,
      kind: walker.kind,
      clearSidewalk: walker.clearSidewalk,
      pose(t) {
        const p = walker.path.at(atBend + direction * (t - 5) * 1.52)

        return { ...p, h: p.h + (direction < 0 ? Math.PI : 0), speed: 1.52 }
      },
    }
  })

  const sim = trafficController(walkers)
  let previous = sim.at(0)

  for (let tick = 1; tick <= 200; tick++) {
    const poses = sim.at(tick / 20)

    for (const [i, p] of poses.entries()) {
      const movement = Math.hypot(p.x - previous[i].x, p.y - previous[i].y)

      expect(movement).toBeGreaterThan(0.01)
      expect(walkers[i].clearSidewalk(p.x, p.y)).toBe(true)
    }

    expect(
      Math.hypot(poses[0].x - poses[1].x, poses[0].y - poses[1].y),
    ).toBeGreaterThan(0.58)
    previous = poses
  }

  for (const [i, p] of previous.entries()) {
    const target = walkers[i].pose(10)

    expect(Math.hypot(p.x - target.x, p.y - target.y)).toBeLessThan(0.5)
  }
})

it('同一条路上的多人相向往返，都能在楼前各自抵达并再次出发', () => {
  const actors = makeTraffic({
    roads: [
      {
        use: 'footway',
        points: [
          [0, 0],
          [140, 0],
        ],
      },
    ],
    fields: [],
    buildings: [hall('第二教学楼', 12), hall('老图书馆', 95)],
    studentSample: 16,
  }).filter((a) => a.kind === 'student' && !a.visit)

  expect(actors.length).toBeGreaterThan(8)

  const arrivals = new Set(
    actors.map((a) => {
      const p = a.path.at(a.path.length)

      return [Math.round(p.x), Math.round(p.y)].join(',')
    }),
  )

  expect(arrivals.size).toBeGreaterThan(3)

  for (const a of actors) a.service.rank = 0

  const sim = trafficController(actors)
  const visits = actors.map(() => new Set())

  for (let i = 0; i < 2900; i++) {
    const poses = sim.at(i / 10, 10)

    for (const [index, p] of poses.entries()) {
      if (p.activity === 'arrived') visits[index].add(p.venue)
    }
  }

  expect(visits.map((s) => s.size)).toEqual(actors.map(() => 2))
})

it('晚间在场所起步前核对返程长度，赶不及当晚到达的学生留在原处', () => {
  const students = makeTraffic({
    roads: [
      {
        use: 'footway',
        points: [
          [0, 0],
          [225, 0],
        ],
      },
    ],
    fields: [],
    buildings: [hall('第二教学楼', 12), hall('老图书馆', 180)],
  })

  const student = students.find((a) => a.kind === 'student' && !a.visit)

  student.service.rank = 0.03

  const shifted = {
    ...student,
    pose: (t) => student.pose(t + student.entryClock),
  }

  expect(trafficController([shifted]).at(0, 21)[0].hidden).toBe(true)
  expect(trafficController([shifted]).at(0, 10)[0].hidden).toBeFalsy()
})

it('校车经过的双向车道内没有抄近道去楼前的斜向步行线', () => {
  const { campus, students } = campusStudents()

  const driving = campus.roads.filter((r) =>
    ['residential', 'service', 'unclassified', 'secondary'].includes(r.use),
  )

  const approaches = students
    .filter((a) => !a.visit)
    .flatMap((a) => a.path.approaches)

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

it('上课铃响后走完路程，在露天场所停留的学生仍可跟随，等下一次出发', () => {
  const students = makeTraffic({
    roads: [
      {
        use: 'footway',
        points: [
          [0, 0],
          [140, 0],
        ],
      },
    ],
    fields: [],
    buildings: [hall('春华广场', 12), hall('运动场', 95)],
  })

  const walker = students.find((a) => a.kind === 'student' && !a.visit)
  // Arrive during the lesson that starts at 10:15.
  const leg = walker.path.length / 1.52

  const shifted = {
    ...walker,
    service: { rank: 0.5 },
    pose: (t) => walker.pose(t + walker.entryClock + leg - 6),
  }

  const sim = trafficController([shifted])
  const p = (t) => sim.at(t, 10 + t / 15)[0]

  expect(p(0).activity).toBe('walking')

  const resting = p(9)

  expect(resting.hidden).toBeFalsy()
  expect(resting.activity).toBe('arrived')

  const atBell = p(14)

  expect([atBell.x, atBell.y]).toEqual([resting.x, resting.y])

  const later = p(22)

  expect(later.activity).toBe('walking')
  expect(Math.hypot(later.x - resting.x, later.y - resting.y)).toBeGreaterThan(
    1,
  )
})

it('楼前有可达门洞时，结束室外行程的学生走进门后停留，再沿原路走出', () => {
  const halls = [hall('第二教学楼', 12), hall('老图书馆', 95)]

  const actors = makeTraffic({
    roads: [
      {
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

  const walker = actors.find((a) => a.kind === 'student' && !a.visit)

  const hallsWithDoor = new Set(
    actors.filter((a) => a.visit).map((a) => a.visit.place.name),
  )

  const leg = walker.path.length / 1.52
  let time = walker.entryClock + leg - 5

  if (!hallsWithDoor.has(walker.pose(time).destination)) time += leg + 0.6

  const target = halls.find((a) => a.name === walker.pose(time).destination)
  const door = actors.find((a) => a.visit?.place.name === target.name).visit

  const shifted = {
    ...walker,
    service: { rank: 0.5 },
    pose: (t) => walker.pose(time + t),
  }

  const sim = trafficController([shifted])

  let arrived = false,
    behindDoor = false,
    cameBack = false,
    last

  for (let tick = 0; tick < 1800; tick++) {
    const t = tick / 20
    // Keep the lesson in session long enough to observe the entire forecourt walk.
    const civil = t < 48 ? Math.min(10.85, 10 + t / 15) : 11.02
    const [p] = sim.at(t, civil)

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

  function occupiedLobby(p) {
    return (
      occupies([p.x, p.y], target) &&
      Math.hypot(p.x - door.door[0], p.y - door.door[1]) < 1.8
    )
  }

  expect([behindDoor, arrived, cameBack]).toEqual([true, true, true])
})

it('图书馆停止接待后，门前等下一程的学生留在室外', async () => {
  const { venueStopover } = await import('../venue-stopover')
  const { student } = visitFixture({ name: '老图书馆' })
  const door = student.visit
  const [x, y] = door.outside

  expect(
    venueStopover(
      { x, y },
      door,
      () => true,
      () => false,
      23,
    ),
  ).toBeNull()
  expect(
    venueStopover(
      { x, y },
      door,
      () => true,
      () => false,
      10,
    ),
  ).toBeTruthy()
})
