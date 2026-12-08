// @vitest-environment jsdom
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { courtAxes } from '@/components/cqupt-campus/world/sports/court'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'

configure({ colors: {}, locale: 'zh', present() {} })

const { swimmingPools } =
  await import('@/components/cqupt-campus/world/campus-scenery')

const campus = makeCampus(
  JSON.parse(readFileSync('public/media/cqupt-campus/campus.geojson', 'utf8')),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
)

const field = requiredFixture(campus.fields.find((f) => f.name === '游泳池'))
const { group } = swimmingPools(field, campus.elevation)
const { point } = courtAxes(field.frame)

group.updateMatrixWorld(true)

function surface(u: number, v: number) {
  const [x, z] = point(u, v)
  const ray = new Raycaster(new Vector3(x, 1000, z), new Vector3(0, -1, 0))

  return ray.intersectObject(group, true).find((h) => h.object.userData.fill)
    ?.object.userData.fill
}

it('东池以北的弧形小池有独立水面，凹入的岸边和两池之间可步行', () => {
  expect(surface(0.91, 0.23)).toBe('sea')
  expect(surface(0.84, 0.25)).toBe('sea')
  expect(surface(0.84, 0.15)).toBe('deck')
  expect(surface(0.78, 0.21)).toBe('deck')
})

it('两座长池端墙错开，西池北端和东池南端各伸出一截', () => {
  expect(surface(0.735, 0.75)).toBe('sea')
  expect(surface(0.735, 0.18)).toBe('deck')
  expect(surface(0.112, 0.75)).toBe('deck')
  expect(surface(0.112, 0.18)).toBe('sea')
})

it('两个长池各有十条居中的泳道标线，两端各留两米并画出转身横线', () => {
  const stripes = requiredFixture(group.getObjectByName('pool-lane-markings'))

  expect(stripes).toBeDefined()

  const { instanceStart, instanceEnd } = meshFixture(stripes.children[0])
    .geometry.attributes

  const lengths = Array.from({ length: instanceStart.count }, (_, i) => {
    const start = new Vector3().fromBufferAttribute(instanceStart, i)
    const end = new Vector3().fromBufferAttribute(instanceEnd, i)

    return start.distanceTo(end)
  })

  expect(lengths.filter((n) => n > 45 && n < 47)).toHaveLength(20)
  expect(lengths.filter((n) => Math.abs(n - 1) < 0.001)).toHaveLength(40)
  expect(lengths).toHaveLength(60)
})

it('学生在两个长池各自的泳道里折返，水面高度恒定，夜间和阵雨暂停', async () => {
  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const swimmers = makeTraffic({
    fields: [field],
    buildings: [],
    roads: [],
    elevation: campus.elevation,
  }).filter((p) => p.kind === 'swimmer')

  expect(swimmers.length).toBeGreaterThanOrEqual(4)

  const basins = field.poolOutlines!.filter((b) => b.lanes)

  const { contains } =
    await import('@/components/cqupt-campus/kernel/footprint')

  const { base } = swimmingPools(field, campus.elevation)
  const used = new Set()

  for (const s of swimmers) {
    const start = s.pose(0, 10)

    const basin = requiredFixture(
      basins.find((b) => contains([start.x, start.y], b.ring)),
    )

    expect(basin).toBeDefined()
    used.add(basin)

    const headings = []

    for (let t = 0; t < 85; t += 1) {
      const p = s.pose(t, 10 + t / 15)

      expect(contains([p.x, p.y], basin.ring)).toBe(true)
      expect(p.surfaceHeight).toBeCloseTo(base - 0.13)
      expect(p.hidden).toBe(false)
      headings.push(p.h)
    }

    expect(Math.max(...headings) - Math.min(...headings)).toBeCloseTo(Math.PI)
  }

  expect(used.size).toBe(2)

  const controller = trafficController(swimmers)

  for (const [seconds, hour, visible] of [
    [0, 10, true],
    [0, 22, false],
    [0, 14, true],
    [110, 15, false],
  ] as const) {
    const poses = controller.at(seconds, hour)

    expect(poses.every((p) => Boolean(p.hidden) === !visible)).toBe(true)
  }
})

it('泳者横卧在水面并交替划臂，近景与远景共用水线', async () => {
  const { Box3 } = await import('three')

  const { buildCampusActor, limbPose } =
    await import('@/components/cqupt-campus/models/actor-model')

  for (const lite of [false, true]) {
    const swimmer = buildCampusActor('swimmer', 0, lite)
    const box = new Box3().setFromObject(swimmer)

    expect(box.max.x - box.min.x).toBeGreaterThan(1.4)
    expect(box.min.y).toBeLessThan(0)
    expect(box.max.y).toBeLessThan(0.7)
    if (!lite) {
      const pose = limbPose(swimmer)

      pose(0, true)

      const arm = requiredFixture(swimmer.getObjectByName('stroke-left'))
      const start = arm.rotation.z

      pose(1, true)
      expect(arm.rotation.z).not.toBe(start)
    }
  }
})

it('正常播放时泳者在雨前和闭馆前游至端墙，先停靠再离场', async () => {
  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const swimmer = requiredFixture(
    makeTraffic({
      fields: [field],
      buildings: [],
      roads: [],
      elevation: campus.elevation,
    }).find((a) => a.kind === 'swimmer'),
  )

  for (const [end, startHour] of [
    [98, 10],
    [85, 21 - 85 / 15],
  ] as const) {
    const at = (t: number) => swimmer.pose(t, startHour + t / 15)
    const before = at(end - 0.05)

    expect(before.hidden).toBe(false)
    expect(
      Math.min(before.distance!, swimmer.path!.length - before.distance!),
    ).toBeLessThan(1.2)
    expect(before.speed).toBe(0)
    expect(
      Math.hypot(before.x - at(end - 0.3).x, before.y - at(end - 0.3).y),
    ).toBeLessThan(0.02)
    expect(at(end + 0.01).hidden).toBe(true)
  }
})

it('同一泳池不同日期和世界有预约空场和实际泳者，暂停或倒回同一时刻可复现', async () => {
  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  function week(worldSeed: string) {
    const people = makeTraffic({
      fields: [{ ...field, worldSeed }],
      buildings: [],
      roads: [],
      worldSeed,
      elevation: campus.elevation,
    }).filter((a) => a.kind === 'swimmer')

    const counts = []

    for (let day = 0; day < 14; day++)
      for (const hour of [10, 16]) {
        const civil = day * 24 + hour,
          time = (civil - 10) * 15

        const swimmers = () =>
          people.filter((p) => !p.pose(time, civil).hidden).map((p) => p.id)

        const expected = swimmers()

        for (const p of people)
          expect(p.pose(time, (day + 1) * 24 + 23).hidden).toBe(true)

        expect(swimmers()).toEqual(expected)
        counts.push(expected)
      }

    return counts
  }

  const a = week('ridge'),
    b = week('valley')

  expect(a).toEqual(week('ridge'))
  expect(a).not.toEqual(b)
  expect(a.some((row) => row.length === 0)).toBe(true)
  expect(a.some((row) => row.length >= 2)).toBe(true)
  expect(new Set(a.map((row) => row.length)).size).toBeGreaterThan(2)
})
