// @vitest-environment jsdom
import { parseCampusCollection } from '@/components/cqupt-campus/kernel/geo-types'
import type { CampusField } from '@/components/cqupt-campus/kernel/model-types'
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { contains, makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const { spectatorStand } =
  await import('@/components/cqupt-campus/world/sports/spectator-stand')

const { outdoorBasketball } =
  await import('@/components/cqupt-campus/world/sports/sports-hall')

const campus = makeCampus(
  JSON.parse(readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8')),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
)

const field = (name: string) =>
  requiredFixture(campus.fields.find((p) => p.name === name))

const roster = (venue: CampusField) =>
  makeTraffic({
    fields: [venue],
    roads: [],
    buildings: [],
    elevation: campus.elevation,
  })

it('太极草坪上的球从传球队员脚边连续滚向同伴，再由同伴控球', () => {
  const team = roster(field('太极运动场'))

  const ball = requiredFixture(
    team.find((a) => a.discipline === 'football' && a.kind === 'ball'),
  )

  expect(ball).toBeDefined()

  let flight = 0
  const touched = new Set()

  for (let step = 0; step < 400; step++) {
    const t = step / 20
    const p = ball.pose(t, 10)
    const next = ball.pose(t + 0.01, 10)

    expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeLessThan(0.35)
    expect(p.altitude).toBeGreaterThanOrEqual(0.105)
    if (p.carrier) {
      const owner = team.find((a) => a.id === p.carrier)!.pose(t, 10)

      expect(Math.hypot(owner.x - p.x, owner.y - p.y)).toBeLessThan(0.85)
      touched.add(p.carrier)
    } else if (p.activity === 'footballPass') flight += 0.05
  }

  expect(touched.size).toBeGreaterThanOrEqual(3)
  expect(flight).toBeGreaterThan(2)
})

it('太极看台的观众坐在真实台阶或座椅上，朝向场内的足球', () => {
  const venue = field('太极运动场')
  const team = roster(venue)

  const people = team.filter(
    (a) => a.pose(0, 10).activity === 'watchingFootball',
  )

  expect(people.length).toBeGreaterThanOrEqual(4)

  const stand = spectatorStand(venue, campus.elevation)

  stand.updateMatrixWorld(true)

  for (const a of people) {
    const p = a.pose(0, 10)

    expect(p.seated).toBe(true)

    const ray = new Raycaster(
      new Vector3(p.x, 1000, p.y),
      new Vector3(0, -1, 0),
    )

    const hit = ['grandstand-seats', 'seating-tiers']
      .flatMap((name) =>
        ray.intersectObject(stand.getObjectByName(name)!, true),
      )
      .sort((a, b) => a.distance - b.distance)[0]

    expect(hit?.point.y).toBeCloseTo(p.surfaceHeight! + 0.45, 2)

    const dx = venue.center[0] - p.x,
      dy = venue.center[1] - p.y

    expect(
      (dx * Math.cos(p.h) + dy * Math.sin(p.h)) / Math.hypot(dx, dy),
    ).toBeGreaterThan(0.65)
  }
})

it('桂花篮球场的示意标准全场、篮网与场外补给休息设施落在场地内', () => {
  const venue = field('桂花篮球场')

  expect(venue.courts).toHaveLength(2)

  const group = outdoorBasketball(venue, campus.elevation)

  expect(
    meshFixture(group.getObjectByName('basket-rims')!.children[0]).geometry
      .attributes.instanceStart.count,
  ).toBe(4 * 32)
  expect(group.getObjectByName('basket-nets')).toBeDefined()
  expect(group.getObjectByName('court-markings')).toBeDefined()
  for (const name of ['court-vending', 'court-rest-benches']) {
    const furnishing = requiredFixture(group.getObjectByName(name))

    expect(furnishing).toBeDefined()
    furnishing.traverse((node) => {
      if (!node.userData.fill) return

      const pos = meshFixture(node).geometry.attributes.position

      for (let i = 0; i < pos.count; i++) {
        const xy = [pos.getX(i), pos.getZ(i)]

        expect(contains(xy, venue.rings[0])).toBe(true)
        expect(
          venue.courts!.every((c) => !contains(xy, [...c.frame, c.frame[0]])),
        ).toBe(true)
      }
    })
  }
})

it('网球跨越球网，落在接球的半场，再到另一名球员的球拍边', () => {
  const venue = field('中心网球场')
  const team = roster(venue)

  const ball = requiredFixture(
    team.find((a) => a.discipline === 'tennis' && a.kind === 'ball'),
  )

  expect(ball).toBeDefined()

  let bounce = 0,
    clears = 0

  const players = team.filter(
    (a) => a.discipline === 'tennis' && a.kind !== 'ball',
  )

  for (let tick = 0; tick < 360; tick++) {
    const t = tick / 60
    const p = ball.pose(t, 10)

    const center = venue.tennisCenters!.reduce((a, b) =>
      Math.hypot(p.x - a[0], p.y - a[1]) < Math.hypot(p.x - b[0], p.y - b[1])
        ? a
        : b,
    )

    if (Math.abs(p.y - center[1]) < 0.3 && p.altitude! > 1.07) clears++
    if (p.altitude! < 0.12 && Math.abs(p.y - center[1]) > 4) bounce++
    if (p.striker)
      expect(
        Math.min(
          ...players.map((a) => {
            const player = a.pose(t, 10)

            return Math.hypot(player.x - p.x, player.y - p.y)
          }),
        ),
      ).toBeLessThan(1.2)
  }

  expect(clears).toBeGreaterThan(0)
  expect(bounce).toBeGreaterThan(0)
  for (const actor of team.filter((a) => a.discipline === 'tennis')) {
    expect(actor.pose(0, 22).hidden).toBe(true)
    expect(actor.pose(110, 15).hidden).toBe(true)
  }
})

it('同一泳道的配速和泳姿按日安排，不同泳者同时练习不同泳姿', () => {
  const people = roster(field('游泳池')).filter((a) => a.kind === 'swimmer')
  const strokes = people.map((a) => a.pose(8, 10).detail)

  expect(new Set(strokes)).toEqual(new Set(['frontCrawl', 'breaststroke']))
  expect(
    people.some((a) => a.pose(8, 10).detail !== a.pose(8, 34).detail),
  ).toBe(true)
})

it('不同篮球场和日实际改变传球线路或投篮位置', () => {
  const venue = field('桂花篮球场')
  const balls = roster(venue).filter((a) => a.kind === 'ball')

  expect(balls).toHaveLength(2)

  const plays = new Set()

  for (let day = 0; day < 5; day++) {
    for (const ball of balls) {
      const p = ball.pose(5, 10 + day * 24)

      plays.add(p.playStyle)
    }
  }

  expect(plays).toEqual(new Set(['giveAndGo', 'perimeter', 'baselineDrive']))

  const shots = balls[0]

  const samples = new Set(
    Array.from({ length: 5 }, (_, day) => {
      const p = shots.pose(7.8, 10 + day * 24)

      return [p.x.toFixed(2), p.y.toFixed(2)].join(',')
    }),
  )

  expect(samples.size).toBeGreaterThan(1)
})

it('踢球时摆腿，网球拍随前臂挥动，实际网球小于足球', async () => {
  const { buildCampusActor, limbPose } =
    await import('@/components/cqupt-campus/models/actor-model')

  const footballer = buildCampusActor('footballer')
  const kick = limbPose(footballer)
  const leg = requiredFixture(footballer.getObjectByName('legR'))

  kick(0, true, false, false, false, 0.39, 'footballKick', { time: -0.18 })

  const before = leg.rotation.z

  kick(0, true, false, false, false, 0.39, 'footballKick', { time: 0.05 })
  expect(leg.rotation.z - before).toBeGreaterThan(0.4)

  const player = buildCampusActor('tennisPlayer')
  const racket = requiredFixture(player.getObjectByName('tennis-racket'))

  expect(racket).toBeDefined()

  const stroke = limbPose(player)

  stroke(0, false, false, false, false, 0.39, 'forehand', { time: -0.2 })
  player.updateMatrixWorld(true)

  const a = new Vector3(0, -0.5, 0).applyMatrix4(racket.matrixWorld)

  stroke(0, false, false, false, false, 0.39, 'forehand', { time: 0.06 })
  player.updateMatrixWorld(true)
  expect(
    a.distanceTo(new Vector3(0, -0.5, 0).applyMatrix4(racket.matrixWorld)),
  ).toBeGreaterThan(0.35)

  const { Box3 } = await import('three')

  const diameter = (kind: string) =>
    new Box3().setFromObject(buildCampusActor(kind)).getSize(new Vector3()).x

  expect(diameter('tennisBall')).toBeCloseTo(0.067, 2)
  expect(diameter('football')).toBeCloseTo(0.22, 2)
})

it('蛙泳双手向外对称划水，自由泳交替绕肩，两种泳姿在远近景都有水纹', async () => {
  const { buildCampusActor, limbPose } =
    await import('@/components/cqupt-campus/models/actor-model')

  for (const lite of [true, false]) {
    const body = buildCampusActor('swimmer', 0, lite)

    expect(body.getObjectByName('swimmer-wake')).toBeDefined()

    const arms = limbPose(body)

    arms(1.2, true, false, false, false, 0.39, 'breaststroke')

    const left = requiredFixture(body.getObjectByName('stroke-left')),
      right = requiredFixture(body.getObjectByName('stroke-right'))

    expect(left.rotation.y).toBeCloseTo(-right.rotation.y)
    expect(Math.abs(left.rotation.y)).toBeGreaterThan(0.1)
    arms(1.2, true, false, false, false, 0.39, 'frontCrawl')
    expect(right.rotation.z - left.rotation.z).toBeCloseTo(Math.PI)
  }
})

it('小网球用地用便携矮网进行短场对练，球员和落点均在实际用地内', async () => {
  const venue = requiredFixture(
    campus.fields.find((f) => f.use === 'tennis' && !f.tennisCenters),
  )

  const team = roster(venue).filter((a) => a.discipline === 'tennis')

  expect(team).toHaveLength(3)

  const { outdoorTennis } =
    await import('@/components/cqupt-campus/world/sports/tennis-court')

  expect(
    outdoorTennis(venue, campus.elevation).getObjectByName('practice-net'),
  ).toBeDefined()
  for (const a of team)
    for (let t = 0; t < 8; t += 0.1) {
      const p = a.pose(t, 10)

      expect(contains([p.x, p.y], venue.rings[0])).toBe(true)
    }
})

it('场上人数与观察对象只包含本场可见人物，避雨、闭场与球都不占人数', async () => {
  const games =
    await import('@/components/cqupt-campus/sim/activities/outdoor-games')

  expect(games.fieldActivity).toBeTypeOf('function')

  const venue = field('中心网球场')
  const team = roster(venue)

  const live = (time: number, civil: number) =>
    games.fieldActivity(
      venue,
      team.map((place) => ({ place, pose: place.pose(time, civil) })),
    )

  expect(live(0, 10).total).toBe(8)
  expect(live(0, 10).samples).toHaveLength(1)
  expect(live(110, 15).total).toBe(0)
  expect(live(0, 22).samples).toHaveLength(0)
})

it('桂花半场三对三在一次投篮后交换攻守，防守者随人移动并举手干扰', () => {
  const venue = field('桂花篮球场')
  const rostered = roster(venue)
  const game = rostered.filter((a) => a.matchSide != null)

  expect(game).toHaveLength(6)

  const ball = requiredFixture(
    rostered.find((a) => a.kind === 'ball' && a.sport === game[0].sport),
  )

  const seen = new Set()
  const defensiveDetails = new Set()
  const last = new Map<number, ReturnType<typeof ball.pose>>()

  for (let tick = 0; tick < 500; tick++) {
    const t = tick / 20,
      p = ball.pose(t, 10)

    const poses = game.map((a) => a.pose(t, 10))

    if (p.carrier) {
      const holder = game.findIndex((a) => a.id === p.carrier)

      expect(holder).toBeGreaterThanOrEqual(0)
      expect(poses[holder].activity).toBe('dribbling')
      expect(
        Math.hypot(p.x - poses[holder].x, p.y - poses[holder].y),
      ).toBeLessThan(0.47)
      seen.add(game[holder].matchSide)
    }

    for (const [i, q] of poses.entries()) {
      const prev = last.get(i)

      if (prev)
        expect(Math.hypot(q.x - prev.x, q.y - prev.y)).toBeLessThan(0.48)

      last.set(i, q)
      if (q.activity === 'guarding') defensiveDetails.add(q.detail)
    }
  }

  expect(seen.size).toBe(2)
  expect(defensiveDetails).toEqual(
    new Set(['markingOpponent', 'contestingShot']),
  )
})

it('暂停直接切换日时，篮球控球者与球也切换到当天的打法', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const team = roster(field('桂花篮球场'))
  const sim = trafficController(team)
  const i = team.findIndex((p) => p.kind === 'ball')

  sim.at(1, 10)

  const days = Array.from(
    { length: 8 },
    (_, day) => sim.at(1, 10 + day * 24, true)[i].playStyle,
  )

  expect(new Set(days).size).toBeGreaterThan(1)
})

it('底线打法切到篮下出手，外线打法保持弧线外距离', () => {
  const venue = field('桂花篮球场')
  const ball = requiredFixture(roster(venue).find((a) => a.kind === 'ball'))
  const hoops = venue.courts!.map((c) => c.hoop)
  const seen = new Set()

  for (let day = 0; day < 16; day++) {
    const shot = ball.pose(8.3, 10 + day * 24)

    const range = Math.min(
      ...hoops.map(([x, y]) => Math.hypot(shot.x - x, shot.y - y)),
    )

    if (shot.playStyle === 'baselineDrive') expect(range).toBeLessThan(3.6)
    if (shot.playStyle === 'perimeter') expect(range).toBeGreaterThan(6.75)

    seen.add(shot.playStyle)
  }

  expect(seen.size).toBe(3)
})

it('桂花场地铺平台不抬高附近两侧车道，球场内的标线和球员在同一平面', () => {
  const data = parseCampusCollection(
    JSON.parse(
      readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
    ),
  )

  data.features = data.features.filter(
    (f) => f.properties.name !== '桂花篮球场',
  )

  const reference = makeCampus(
    data,
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  )

  const venue = field('桂花篮球场')

  let drift = 0,
    samples = 0

  for (const road of campus.roads.filter((r) =>
    ['service', 'residential', 'unclassified', 'secondary'].includes(r.use!),
  )) {
    for (let j = 1; j < road.points.length; j++) {
      const [x, y] = road.points[j - 1]

      const dx = road.points[j][0] - x,
        dy = road.points[j][1] - y

      const length = Math.hypot(dx, dy)

      for (let step = 0; step < length; step += 1) {
        const a = x + (dx * step) / length,
          b = y + (dy * step) / length

        if (Math.hypot(a - venue.center[0], b - venue.center[1]) > 95) continue

        for (const side of [-3.35, -1.45, 0, 1.45, 3.35]) {
          const u = a - (dy * side) / length,
            v = b + (dx * side) / length

          drift = Math.max(
            drift,
            Math.abs(reference.elevation(u, v) - campus.elevation(u, v)),
          )
          samples++
        }
      }
    }
  }

  expect(samples).toBeGreaterThan(700)
  expect(drift).toBeLessThan(0.01)
  for (const c of venue.courts!)
    for (const corner of c.frame)
      expect(campus.elevation(...corner)).toBeCloseTo(
        campus.elevation(...c.center),
        2,
      )
})

it('两个工作日的三对三逐回合决定传球和命中，计分只累计本场已经投中的球', () => {
  const venue = field('桂花篮球场')
  const ball = requiredFixture(roster(venue).find((a) => a.kind === 'ball'))
  const logs = []

  for (const day of [0, 3]) {
    const civil = day * 24 + 10
    let score = 0
    const teamScores = [0, 0]

    const outcomes: boolean[] = [],
      passes = new Set(),
      styles = new Set()

    for (let n = 0; n < 24; n++) {
      const shot = ball.pose(n * 12 + 9.81, civil)
      const pass = ball.pose(n * 12 + 3.3, civil)
      const made = shot.activity === 'basket'

      if (made) {
        const points = shot.playStyle === 'perimeter' ? 3 : 2

        score += points
        teamScores[n % 2] += points
      }

      expect(shot.teamScores).toEqual(teamScores)

      expect(shot.score).toBe(score)
      styles.add(shot.playStyle)
      passes.add(pass.altitude!.toFixed(2))
      outcomes.push(made)
    }

    expect(styles.size).toBe(3)
    expect(passes.size).toBeGreaterThan(1)
    expect(outcomes.some((v, i) => i >= 3 && v !== outcomes[i - 3])).toBe(true)
    expect(outcomes.filter(Boolean).length).toBeGreaterThan(4)
    expect(outcomes.filter((v) => !v).length).toBeGreaterThan(4)
    logs.push(outcomes.join(','))
  }

  expect(logs[0]).not.toBe(logs[1])
})

it('足球连续配合中传给不同方向的队友，同一名队员不会每次只找一个人', () => {
  const team = roster(field('太极运动场'))
  const ball = requiredFixture(team.find((a) => a.kind === 'ball'))
  const targets = new Map<string, Set<string>>()
  let last

  for (let t = 0; t < 85; t += 0.15) {
    const p = ball.pose(t, 10)

    if (!p.carrier || p.carrier === last) continue
    if (last) {
      if (!targets.has(last)) targets.set(last, new Set())

      targets.get(last)!.add(p.carrier)
    }

    last = p.carrier
  }

  expect([...targets.values()].some((receivers) => receivers.size > 1)).toBe(
    true,
  )
})
