// @vitest-environment jsdom
import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'

configure({ colors: {}, locale: 'zh', present() {} })

const source = JSON.parse(
  readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8'),
)

const campus = makeCampus(
  source,
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
)

const field = requiredFixture(
  campus.fields.find((f) => f.name === '灯光篮球场'),
)

it('灯光篮球场保留九处公开点位，在各自的平整台面布置28米乘15米全场', () => {
  expect(field.courts).toHaveLength(9)

  const [west, east] = [
    Math.min(...field.courts!.map((c) => c.center[0])),
    Math.max(...field.courts!.map((c) => c.center[0])),
  ]

  expect(east - west).toBeGreaterThan(40)
  expect(east - west).toBeLessThan(42)

  const heights = field.courts!.flatMap(({ frame, center }) => {
    const [a, b, c] = frame

    expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeCloseTo(15)
    expect(Math.hypot(c[0] - b[0], c[1] - b[1])).toBeCloseTo(28)

    return [center, ...frame].map((p) => campus.elevation(...p))
  })

  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.02)
})

it('篮球队员在每一拍都给同伴留出转身退场的空间', () => {
  const traffic = makeTraffic(campus)

  const fields = new Set(
    traffic.filter((a) => a.kind === 'player').map((a) => a.sport),
  )

  for (const sport of fields) {
    const players = traffic.filter(
      (a) => a.kind === 'player' && a.sport === sport,
    )

    let clearance = Infinity

    for (let tick = 0; tick < 720; tick++) {
      const poses = players.map((a) => a.pose(tick / 60))

      for (const [i, p] of poses.entries())
        for (const q of poses.slice(i + 1))
          clearance = Math.min(clearance, Math.hypot(q.x - p.x, q.y - p.y))
    }

    // The walkers' 0.62 m shoulder envelopes must also clear while turning.
    expect(clearance, sport!.field.name).toBeGreaterThan(0.62 * Math.SQRT2)
  }
})

it('十八副篮圈、球网和场线按相同坐标绘制，投中时球心穿过场上的篮圈', async () => {
  const { outdoorBasketball } =
    await import('@/components/cqupt-campus/world/sports/sports-hall')

  const group = outdoorBasketball(field, campus.elevation)

  const rims = meshFixture(group.getObjectByName('basket-rims')!.children[0])
    .geometry.attributes.instanceStart

  const lines = meshFixture(
    group.getObjectByName('court-boundaries')!.children[0],
  ).geometry.attributes.instanceStart

  expect(rims.count).toBe(18 * 32)
  expect(lines.count).toBe(9 * 4)
  expect(group.getObjectByName('basket-nets')).toBeDefined()
  expect(group.getObjectByName('court-markings')).toBeDefined()

  const centres = Array.from({ length: 18 }, (_, i) => {
    const box = new Box3()

    for (let j = 0; j < 32; j++)
      box.expandByPoint(new Vector3().fromBufferAttribute(rims, i * 32 + j))

    const c = box.getCenter(new Vector3())

    expect(c.y - campus.elevation(c.x, c.z)).toBeCloseTo(3.05, 2)

    return c
  })

  const traffic = makeTraffic(campus)

  const ball = requiredFixture(
    traffic.find((a) => a.kind === 'ball' && a.pose(0).venue === field.name),
  )

  const shot = ball.pose(9.8)

  expect(
    Math.min(
      ...centres.map((c) =>
        Math.hypot(
          c.x - shot.x,
          c.z - shot.y,
          c.y - campus.elevation(shot.x, shot.y) - shot.altitude!,
        ),
      ),
    ),
  ).toBeLessThan(0.005)
})

it('球场两侧的高杆在黄昏开灯，闭场时照到最后一位离开，天亮后关闭', async () => {
  const { courtFloodlights } =
    await import('@/components/cqupt-campus/world/sports/court-floodlights')

  expect(courtFloodlights).toBeTypeOf('function')

  const lights = courtFloodlights(field, campus.elevation)
  const ground = requiredFixture(lights.group.getObjectByName('lamp-light'))

  const heads = requiredFixture(
    lights.group.getObjectByName('floodlight-lenses'),
  )

  const lenses = requiredFixture(
    heads.children.find((o) => o.userData.fill === 'lamp'),
  )

  const on = meshFixture(lenses).material
  const points = meshFixture(lenses).geometry.attributes.position
  const min = field.courts!.map(() => Infinity)

  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getZ(i)

    expect(points.getY(i) - campus.elevation(x, y)).toBeGreaterThan(10)
    for (const [j, c] of field.courts!.entries()) {
      const gx = x - c.center[0],
        gy = y - c.center[1]

      min[j] = Math.min(min[j], Math.hypot(gx, gy))
    }
  }

  expect(Math.max(...min)).toBeLessThan(35)

  const edge = { x: field.center[0], y: field.center[1] }

  lights.update(16, 0, [])
  expect(ground.visible).toBe(false)
  lights.update(20, 0.75, [])
  expect(ground.visible).toBe(true)
  expect(meshFixture(lenses).material).toBe(on)
  lights.update(21.02, 1, [{ pose: edge }])
  expect(ground.visible).toBe(true)
  lights.update(21.05, 1, [
    { pose: { ...edge, hidden: true } },
    { pose: { x: 0, y: 0 } },
  ])
  expect(ground.visible).toBe(false)
  expect(meshFixture(lenses).material).not.toBe(on)
  lights.update(4, 1, [])
  expect(ground.visible).toBe(false)
})

it('暂停从下午快进到22点，灯光篮球场的球员和篮球已离场', async () => {
  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const team = makeTraffic(campus).filter((a) => a.sport?.field === field)
  const sim = trafficController(team)

  expect(sim.at(0, 16).some((p) => p.activity === 'dribbling')).toBe(true)
  for (let hour = 16.25; hour <= 22; hour += 0.25) sim.at(0, hour, false)

  expect(sim.at(0, 22, true).every((p) => p.hidden)).toBe(true)
})

it('灯光篮球场三个分开的球场各自有队员和一只球，分组独立练习', () => {
  const teams = new Map<CampusActor['sport'], CampusActor[]>()

  for (const actor of makeTraffic({ ...campus, fields: [field] })) {
    if (actor.sport?.field !== field) continue

    const team = teams.get(actor.sport) ?? []

    team.push(actor)
    teams.set(actor.sport, team)
  }

  expect(teams.size).toBe(3)

  const courts = new Set()
  const phases = new Set()

  for (const team of teams.values()) {
    const ball = requiredFixture(team.find((a) => a.kind === 'ball'))

    expect(team.filter((a) => a.kind === 'player')).toHaveLength(3)

    const pose = ball.pose(0)

    phases.add(pose.activity)

    const nearest = field.courts!.reduce((a, b) =>
      Math.hypot(a.center[0] - pose.x, a.center[1] - pose.y) <
      Math.hypot(b.center[0] - pose.x, b.center[1] - pose.y)
        ? a
        : b,
    )

    courts.add(nearest)
  }

  expect(courts.size).toBe(3)
  expect(phases.size).toBeGreaterThan(1)
})
