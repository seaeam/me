import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { actorLabels } from './traffic-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { outdoorStudentSample } from '@/components/cqupt-campus/data/campus-population'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { occupies } from '@/components/cqupt-campus/kernel/clearance'
import { segmentDistance } from '@/components/cqupt-campus/kernel/footprint'
import { assert, expect, it } from 'vitest'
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

it('进楼访客离开时沿原路走回另一座楼的门前', () => {
  const a = hall('第二教学楼', 12)
  const b = hall('老图书馆', 95)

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
    buildings: [a, b],
  })

  const visitor = requiredFixture(actors.find((actor) => actor.visit))
  const origin = visitor.visit!.place.id === a.id ? b : a

  const returning = requiredFixture(
    Array.from({ length: 250 }, (_, t) => visitor.pose(t)).find(
      (p) => p.returning && !p.waiting && !p.indoor,
    ),
  )

  expect(returning.destination).toBe(origin.name)

  const arrived = requiredFixture(
    Array.from({ length: 250 }, (_, t) => visitor.pose(t)).find(
      (p) => p.waiting && !p.indoor,
    ),
  )

  expect(arrived.activity).toBe('arrived')
  expect(arrived.venue).toBe(origin.name)

  const p = visitor.path!.at(0)

  expect(p.x).toBeGreaterThanOrEqual(origin.box.minX - 2)
  expect(p.x).toBeLessThanOrEqual(origin.box.maxX + 2)
  expect(origin.box.minY - p.y).toBeCloseTo(1)
})

function campusStudents() {
  const geo = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    geo('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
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

    expect(places.has(first.destination ?? first.venue!)).toBe(true)
  }
})

it('59 栋和宁静苑 9 舍之间的两条路线在弯道汇合，两人连续绕过对方', () => {
  const { students } = campusStudents()

  const walkers = (
    [
      ['student-496', 15.698, 1],
      ['student-498', 15.218, -1],
    ] as const
  ).map(([id, atBend, direction]) => {
    const walker = requiredFixture(students.find((a) => a.id === id))

    return {
      ...actorLabels,
      id,
      kind: walker.kind,
      clearSidewalk: walker.clearSidewalk,
      pose(t: number) {
        const p = walker.path!.at(atBend + direction * (t - 5) * 1.52)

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
      expect(walkers[i].clearSidewalk!(p.x, p.y)).toBe(true)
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
    buildings: [hall('第二教学楼', 12), hall('老图书馆', 95)],
    studentSample: 16,
  }).filter((a) => a.kind === 'student' && !a.visit)

  expect(actors.length).toBeGreaterThan(8)

  const arrivals = new Set(
    actors.map((a) => {
      const p = a.path!.at(a.path!.length)

      return [Math.round(p.x), Math.round(p.y)].join(',')
    }),
  )

  expect(arrivals.size).toBeGreaterThan(3)

  for (const a of actors) a.service!.rank = 0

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
        kind: 'road' as const,
        id: 'road',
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

  const student = requiredFixture(
    students.find((a) => a.kind === 'student' && !a.visit),
  )

  student.service!.rank = 0.03

  const shifted = {
    ...student,
    pose: (t: number) => student.pose(t + student.entryClock!),
  }

  expect(trafficController([shifted]).at(0, 21)[0].hidden).toBe(true)
  expect(trafficController([shifted]).at(0, 10)[0].hidden).toBeFalsy()
})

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

it('上课铃响后走完路程，在露天场所停留的学生仍可跟随，等下一次出发', () => {
  const students = makeTraffic({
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
    fields: [
      {
        ...hall('春华广场', 12),
        events: undefined,
        frame: hall('春华广场', 12).rings[0],
        kind: 'sport',
        use: 'square',
      },
      {
        ...hall('运动场', 95),
        events: undefined,
        frame: hall('运动场', 95).rings[0],
        kind: 'sport',
        use: 'athletics',
      },
    ],
    buildings: [],
  })

  const walker = requiredFixture(
    students.find((a) => a.kind === 'student' && !a.visit),
  )

  // Arrive during the lesson that starts at 10:15.
  const leg = walker.path!.length / 1.52

  const shifted = {
    ...walker,
    service: { rank: 0.5 },
    pose: (t: number) => walker.pose(t + walker.entryClock! + leg - 6),
  }

  const sim = trafficController([shifted])
  const p = (t: number) => sim.at(t, 10 + t / 15)[0]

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

it('图书馆停止接待后，门前等下一程的学生留在室外', async () => {
  const { venueStopover } =
    await import('@/components/cqupt-campus/sim/traffic/venue-stopover')

  const { visitor: student } = visitFixture({ name: '老图书馆' })
  const door = student.visit
  const [x, y] = door.outside

  expect(
    venueStopover(
      { x, y, h: 0, speed: 0 },
      door,
      () => true,
      () => false,
      23,
    ),
  ).toBeNull()
  expect(
    venueStopover(
      { x, y, h: 0, speed: 0 },
      door,
      () => true,
      () => false,
      10,
    ),
  ).toBeTruthy()
})

it('宁静苑2舍西端的学生能沿外墙绕到东端宿舍门', () => {
  const { students } = campusStudents()
  const walker = requiredFixture(students.find((a) => a.id === 'student-67'))
  const arrival = walker.pose(walker.entryClock!)
  const visit = students.find((a) => a.visit?.place.name === '宁静苑2舍')!.visit
  const stay = requiredFixture(walker.stopover!(arrival, 10))

  expect(stay).toBeTruthy()

  let crossed = false

  for (let t = 0; t < 120; t += 0.1) {
    const p = requiredFixture(stay.step(0.1, false, () => true))

    if (!p.entrance) expect(walker.clearSidewalk!(p.x, p.y)).toBe(true)
    if (p.indoor) {
      const side =
        (p.x - visit!.door[0]) * visit!.u[0] +
        (p.y - visit!.door[1]) * visit!.u[1]

      expect(Math.abs(side)).toBeLessThan(1.15)
      crossed = true
      break
    }
  }

  expect(crossed).toBe(true)
})

it('凌晨恢复的普通学生与教室访客都从原步道起步', () => {
  const { students } = campusStudents()

  for (const id of ['student-174', 'student-196']) {
    const actor = requiredFixture(students.find((a) => a.id === id))
    const origin = actor.pose(actor.entryClock!)
    const controller = trafficController([actor])
    const [night] = controller.at(0, 4)

    expect(night.hidden).toBe(true)

    let first

    for (let tick = 1; tick < 1200; tick++) {
      const t = tick / 10,
        [p] = controller.at(t, 4 + t / 15)

      if (!p.hidden) {
        first = p
        break
      }
    }

    assert.isDefined(first, id)
    expect(first.entrance, id).toBeFalsy()
    expect(first.indoor, id).toBeFalsy()
    expect(Math.hypot(first.x - origin.x, first.y - origin.y), id).toBeLessThan(
      0.3,
    )
  }
})

it('没有预约桌的宁静苑9舍采用剖面模型预留的同一扇示意门', async () => {
  const { illustratedEntrance } =
    await import('@/components/cqupt-campus/world/landmarks/illustrated-entrance')

  const { campus, students } = campusStudents()

  const hall = requiredFixture(
    campus.buildings.find((b) => b.name === '宁静苑9舍'),
  )

  const doorway = requiredFixture(illustratedEntrance(hall, campus.elevation))
  const walker = requiredFixture(students.find((a) => a.id === 'student-290'))

  expect(students.some((a) => a.visit?.place.id === hall.id)).toBe(false)

  const stay = requiredFixture(
    walker.stopover!(walker.pose(walker.entryClock!), 4),
  )

  expect(stay?.pose.venue).toBe(hall.name)

  let last = stay.pose

  for (let n = 0; n < 1400; n++) {
    const p = requiredFixture(stay.step(0.1, false, () => true))

    if (!last.indoor && p.indoor) {
      expect(p.entrance).toBe(hall.id)
      expect(
        Math.hypot(p.x - doorway.door[0], p.y - doorway.door[1]),
      ).toBeLessThan(1.15)

      return
    }

    last = p
  }

  throw Error('未通过示意门进入宿舍')
})

it('原9栋和10栋的楼前集合点与门前路线给花盆、凸窗留出行人肩宽', () => {
  const { students } = campusStudents()

  const doors = students
    .map((a) => a.visit)
    .filter((v) => v?.place.entrancePhoto)

  let checked = 0

  for (const v of doors) {
    const sides = v!.place.formerNumber === 9 ? [-1, 1] : [1]

    let closestBay = Infinity,
      closestPlanter = Infinity

    let bayWalker, planterWalker

    function check(p: { x: number; y: number }, id: string) {
      const x = p.x - v!.door[0],
        y = p.y - v!.door[1]

      const side = -x * v!.n[1] + y * v!.n[0]
      const front = -x * v!.n[0] - y * v!.n[1]

      for (const sign of sides) {
        const lateral = side * sign

        const toBay = Math.hypot(
          Math.max(1.15 - lateral, 0, lateral - 2.9),
          Math.max(
            -front,
            0,
            front - (v!.place.formerNumber === 9 ? 0.95 : 1.03),
          ),
        )

        const toPlanter = Math.hypot(lateral - 2.2, front - 1.52)

        if (!Number.isFinite(toBay + toPlanter))
          throw new Error(id + ' 路线坐标无效')
        if (toBay < closestBay) {
          closestBay = toBay
          bayWalker = id
        }
        if (toPlanter < closestPlanter) {
          closestPlanter = toPlanter
          planterWalker = id
        }
      }
    }

    for (const a of students) {
      for (const d of [0, a.path!.length]) {
        const p = a.path!.at(d)

        const belongs =
          d === 0
            ? a.pose(a.entryClock! - 0.01).venue === v!.place.name
            : (a.visit?.place.name ??
                a.pose(a.entryClock! + 0.1).destination) === v!.place.name

        if (!belongs) continue

        checked++
        for (let i = 0; i <= 6; i += 0.25)
          check(a.path!.at(d === 0 ? i : d - i), a.id)

        if (a.visit === v && d > 0) continue

        const dx = p.x - v!.door[0],
          dy = p.y - v!.door[1]

        const side = dx * v!.u[0] + dy * v!.u[1]
        const depth = dx * v!.n[0] + dy * v!.n[1]

        expect(
          depth > 1.55 || depth < -v!.run - 1 || Math.abs(side) > 2.2,
          a.id + ' 等候区',
        ).toBe(true)

        const arrival = { ...p, speed: 0, returning: d > 0 }

        for (const out of [false, true]) {
          const stay = requiredFixture(a.stopover!(arrival, 8))

          expect(stay, a.id).toBeTruthy()

          for (let i = 0; i < 1200; i++) {
            const next = requiredFixture(stay.step(0.1, out, () => true))

            check(next, a.id)
            if (next.hidden || next === arrival) break
          }
        }
      }
    }

    expect(closestBay, bayWalker + ' 到玻璃边厅').toBeGreaterThan(0.3)
    expect(closestPlanter, planterWalker + ' 到花盆中心').toBeGreaterThan(0.62)
  }

  expect(checked).toBeGreaterThan(12)
})

it('临车道的兴业苑3舍和明理苑9舍沿人行侧进门，门廊脚端留在路缘内', async () => {
  const { pedestrianCrossings } =
    await import('@/components/cqupt-campus/sim/traffic/pedestrian-crossings')

  const { campus, students } = campusStudents()
  const { blocksApproach } = pedestrianCrossings(campus.roads)

  for (const name of ['兴业苑3舍', '明理苑9舍']) {
    const walker = requiredFixture(
      students.find((a) => a.pose(a.entryClock! - 0.01).venue === name),
    )

    const stay = requiredFixture(
      walker.stopover!(walker.pose(walker.entryClock!), 10),
    )

    expect(stay, name).toBeTruthy()

    let arrived = false

    for (let n = 0; n < 1200; n++) {
      const p = requiredFixture(stay.step(0.1, false, () => true))
      const xy: Coordinate = [p.x, p.y]

      expect(blocksApproach(xy, xy), name + ' 路缘').toBe(false)
      if (p.hidden) {
        arrived = true
        break
      }
    }

    expect(arrived).toBe(true)
  }
})

it('长波楼与实验楼B栋从背面绕行时能避开相邻楼体，到达自己楼的入口', () => {
  const { campus, students } = campusStudents()

  for (const name of ['长波楼', '实验楼B栋']) {
    const place = requiredFixture(campus.buildings.find((b) => b.name === name))

    const walkers = students.filter(
      (a) => a.pose(a.entryClock! - 0.01).venue === name,
    )

    expect(walkers.length).toBeGreaterThan(4)
    for (const a of walkers) {
      const stay = requiredFixture(a.stopover!(a.pose(a.entryClock!), 8))

      let pose: CampusPose | null = stay.pose,
        crossedWall = false

      for (let step = 0; pose && !pose.indoor && step < 700; step++) {
        pose = stay.step(0.4, false, () => true)
        if (pose && !pose.entrance && !a.clearSidewalk!(pose.x, pose.y))
          crossedWall = true
      }

      expect(crossedWall, a.id).toBe(false)
      expect(pose?.indoor, a.id + ' ' + name).toBe(place.id)
    }
  }
})

it('同一人从同一栋楼出发能换目的地，变化发生在回到起点之后', () => {
  const actors = makeTraffic({
    worldSeed: 'hills',
    studentSample: 30,
    roads: [
      {
        kind: 'road',
        id: 'road',
        use: 'footway',
        points: [
          [0, 0],
          [260, 0],
        ],
      },
    ],
    fields: [],
    buildings: [
      hall('食堂', 12),
      hall('图书馆', 90),
      hall('宿舍', 170),
      hall('教学楼', 220),
    ],
  })

  const walkers = actors.filter((a) => a.kind === 'student' && !a.visit)

  const routes = walkers.map(
    (a) =>
      new Set(
        Array.from({ length: 200 }, (_, i) => a.pose(i * 6))
          .filter((p) => !p.returning && p.destination)
          .map((p) => p.destination),
      ),
  )

  expect(routes.some((r) => r.size > 1)).toBe(true)

  const actor = walkers[routes.findIndex((r) => r.size > 1)]
  const initial = actor.pose(0)
  let last = initial

  for (let i = 1; i < 3000; i++) {
    const p = actor.pose(i / 5)

    expect(Math.hypot(p.x - last.x, p.y - last.y)).toBeLessThan(0.4)
    if (p.route !== last.route) expect(p.distance).toBeCloseTo(0)

    last = p
  }

  expect(actor.pose(0)).toEqual(initial)
})
