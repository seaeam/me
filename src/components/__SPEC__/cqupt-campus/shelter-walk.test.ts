import type { CampusBuilding } from '@/components/cqupt-campus/kernel/model-types'
import { buildingFixture } from './visit-fixture'
import { fieldFixture } from './model-fixture'
import { actorLabels } from './traffic-fixture'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { shelterWalk } from '@/components/cqupt-campus/sim/activities/shelter-walk'
import { occupies } from '@/components/cqupt-campus/kernel/clearance'

function block(name: string, x: number) {
  return buildingFixture({
    kind: 'building',
    name,
    use: 'apartments',
    center: [x + 5, 0],
    box: { minX: x, maxX: x + 10, minY: -5, maxY: 5 },
    rings: [
      [
        [x, -5],
        [x + 10, -5],
        [x + 10, 5],
        [x, 5],
        [x, -5],
      ],
    ],
  })
}

it('运动员返寝只走向学生宿舍，即使教工住宅就在球场附近', () => {
  const homes = [block('茶花园25栋', 12), block('香樟园10栋', 30)]
  const dorm = block('明理苑2舍', 55)
  const field = fieldFixture({ center: [0, 0] })
  const walk = requiredFixture(shelterWalk(field, [...homes, dorm], []))
  const path = requiredFixture(walk(field.center, 1))
  const end = path.at(path.length)

  expect(end.x).toBeGreaterThan(53)
  expect(end.x).toBeLessThan(67)
  expect(shelterWalk(field, homes, [])).toBeNull()
})

it('斜放的宿舍把返寝终点放在外墙旁，保留到达的楼名', () => {
  const dorm: CampusBuilding = {
    ...block('宁静苑2舍', 30),
    center: [40, 10],
    box: { minX: 20, minY: -10, maxX: 60, maxY: 30 },
    rings: [
      [
        [20, 0],
        [30, -10],
        [60, 20],
        [50, 30],
        [20, 0],
      ],
    ],
  }

  const field = fieldFixture({ center: [10, 30] })
  const path = requiredFixture(shelterWalk(field, [dorm], [])!(field.center, 1))
  const { x, y } = path.at(path.length)

  expect(occupies([x, y], dorm, 1.5)).toBe(true)
  expect(occupies([x, y], dorm, 1)).toBe(false)
  expect(path.destination).toBe(dorm.name)
})

it('球员返寝进门休息，返场时从空闲的室外步道接续', async () => {
  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const { trafficController } =
    await import('@/components/cqupt-campus/sim/traffic/traffic-controller')

  const { place } = (await import('./visit-fixture')).visitFixture({
    name: '宁静苑2舍',
    use: 'dormitory',
  })

  const field = fieldFixture({
    name: '球场',
    use: 'basketball',
    frame: [
      [0, 0],
      [30, 0],
      [30, 18],
      [0, 18],
    ],
  })

  const actors = makeTraffic({
    roads: [
      {
        kind: 'road' as const,
        id: 'road',
        use: 'footway',
        points: [
          [0, 0],
          [36, 0],
        ],
      },
    ],
    fields: [field],
    buildings: [place],
  })

  const visit = actors.find((a) => a.visit)!.visit
  const athletes = actors.filter((a) => a.sport)
  const sim = trafficController(athletes)

  let walkedInside = false,
    rested = false,
    backOutside = false,
    last

  for (let tick = 0; tick < 2400; tick++) {
    const [p] = sim.at(tick / 10, 15)

    if (p.activity === 'homebound' && occupies([p.x, p.y], place))
      walkedInside = true
    if (p.activity === 'sheltering' && p.hidden) {
      expect(occupies([p.x, p.y], place)).toBe(true)
      expect(
        Math.hypot(p.x - visit!.door[0], p.y - visit!.door[1]),
      ).toBeLessThan(1.8)
      rested = true
    }
    if (rested && last?.hidden && !p.hidden && p.activity === 'backToCourt') {
      expect(p.entrance).toBeFalsy()
      expect(occupies([p.x, p.y], place)).toBe(false)
      expect(p.speed).toBeLessThan(2.5)
      backOutside = true
    }
    if (backOutside) break

    last = p
  }

  expect([walkedInside, rested, backOutside]).toEqual([true, true, true])
})

it('没有门洞的宿舍保留楼前休息的运动员，场地无返寝路线时在场边等候', async () => {
  const { sportSessions } =
    await import('@/components/cqupt-campus/sim/activities/sport-session')

  const field = fieldFixture({ center: [0, 0] })
  const dorm = block('宁静苑2舍', 12)

  for (const walk of [shelterWalk(field, [dorm], []), null]) {
    const runner = {
      ...actorLabels,
      id: 'runner',
      kind: 'runner',
      pose: () => ({ x: 0, y: 0, h: 0, speed: 2, venue: '操场' }),
      sport: { field, walk },
    }

    const sessions = sportSessions([runner])
    const space = { place() {}, canWalk: () => true }

    sessions.step(0, 0, 20, space)
    for (let tick = 0; tick < 300; tick++)
      sessions.step(tick / 10, 0.1, 21, space)

    const p = requiredFixture(sessions.positions.get(0))

    expect(p.speed).toBe(0)
    expect(p.hidden).toBeFalsy()
    expect(p.venue).toBe(walk ? dorm.name : '操场')
  }
})

it('场上队员与建筑剖面共用未分配道路访客的宿舍门洞', async () => {
  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const dorm: CampusBuilding = {
    ...block('明理苑2舍', 65),
    id: 'dorm',
    height: 12,
    levels: 3,
  }

  const field = fieldFixture({
    name: '球场',
    use: 'basketball',
    frame: [
      [0, 0],
      [30, 0],
      [30, 18],
      [0, 18],
    ],
  })

  const actors = makeTraffic({
    roads: [
      {
        kind: 'road' as const,
        id: 'road',
        use: 'footway',
        points: [
          [0, 80],
          [36, 80],
        ],
      },
    ],
    fields: [field],
    buildings: [dorm],
  })

  expect(actors.some((a) => a.visit)).toBe(false)

  const player = requiredFixture(actors.find((a) => a.kind === 'player'))
  const at = player.pose(0)
  const path = requiredFixture(player.sport!.walk!([at.x, at.y], 1))

  expect(path.entrance?.place).toBe(dorm)

  const end = path.at(path.length)

  expect(occupies([end.x, end.y], dorm)).toBe(true)
})
