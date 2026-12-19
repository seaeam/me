// @vitest-environment jsdom
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { readFileSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'
import { venueActivity } from '@/components/cqupt-campus/data/venues'

configure({ colors: {}, locale: 'zh', present() {} })

async function openHall(seed?: string) {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const json = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    json('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    json('atlas'),
    seed,
  )

  const hall = makeBuilding(
    campus.buildings.find((p) => p.name === '风雨操场')!,
    campus.elevation,
  )

  openSection(hall, true)

  return hall
}

it('风雨操场首层球台与球网按实物高度落地，楼上三块足尺篮球场各有一对篮圈', async () => {
  const hall = await openHall()

  hall.group.updateMatrixWorld(true)

  const [ground, upper] = hall.section!.floors
  const tops = requiredFixture(ground.getObjectByName('table-tops'))

  expect(tops).toBeDefined()

  const net = requiredFixture(ground.getObjectByName('table-nets'))

  expect(
    new Box3().setFromObject(tops.children.find((mesh) => mesh.userData.fill)!)
      .max.y - hall.base,
  ).toBeCloseTo(0.76, 3)
  expect(new Box3().setFromObject(net).max.y - hall.base).toBeCloseTo(0.9125, 3)
  expect(upper.getObjectByName('table-tops')).toBeUndefined()
  expect(ground.getObjectByName('court-boundaries')).toBeUndefined()

  const edges = meshFixture(
    upper.getObjectByName('court-boundaries')!.children[0],
  ).geometry.attributes

  const lengths = []

  for (let i = 0; i < edges.instanceStart.count; i++) {
    const a = edges.instanceStart,
      b = edges.instanceEnd

    lengths.push(
      Math.round(Math.hypot(b.getX(i) - a.getX(i), b.getZ(i) - a.getZ(i))),
    )
  }

  expect(lengths.sort((a, b) => a - b)).toEqual([
    ...Array(6).fill(15),
    ...Array(6).fill(28),
  ])

  const rims = requiredFixture(upper.getObjectByName('basket-rims'))

  expect(
    meshFixture(rims.children[0]).geometry.attributes.instanceStart.count,
  ).toBe(6 * 32)
  expect(
    new Box3().setFromObject(rims).max.y - upper.position.y - hall.base,
  ).toBeCloseTo(3.05, 3)
})

it('两层的运动员和球在同一比赛时钟上，闭馆后一同离场', async () => {
  const hall = await openHall()

  expect(venueActivity(hall.place, 0, 10).action).toBe('training')

  const participants = hall.section!.visitors.filter((p) => p.play)

  expect(participants.filter((p) => p.floor === 1).length).toBe(45)
  expect(participants.filter((p) => p.floor === 2).length).toBe(24)

  const balls = participants.filter((p) => p.kind === 'ball')

  expect(balls.length).toBe(18)

  const ping = balls[0],
    basketball = balls.find((b) => b.floor === 2)!

  expect(positionOccupant(ping, hall, 0.35, 10).activity).toBe('rally')
  expect(ping.group.position.y - hall.base).toBeGreaterThan(0.9325)
  positionOccupant(ping, hall, 0.56, 10)
  expect(ping.group.position.y - hall.base).toBeCloseTo(0.78, 3)

  const score = positionOccupant(basketball, hall, 9.8, 10)

  expect(score.activity).toBe('basket')
  expect(basketball.group.position.y - hall.base).toBeCloseTo(3.05)

  const rims = meshFixture(
    hall.section!.floors[1].getObjectByName('basket-rims')!.children[0],
  ).geometry.attributes.instanceStart

  let nearest = Infinity

  for (let i = 0; i < rims.count; i++)
    nearest = Math.min(
      nearest,
      Math.hypot(
        rims.getX(i) - basketball.group.position.x,
        rims.getZ(i) - basketball.group.position.z,
      ),
    )

  expect(nearest).toBeCloseTo(0.225, 2)
  for (const athlete of participants) {
    expect(positionOccupant(athlete, hall, 0, 22).hidden).toBe(true)
    expect(athlete.group.visible).toBe(false)
  }
})

it('乒乓球回到击球一侧时能碰到挥出的球拍', async () => {
  const hall = await openHall()
  const players = hall.section!.visitors.filter((p) => p.tableTennis)
  const ball = requiredFixture(players.find((p) => p.kind === 'ball'))

  for (const [i, t] of [0, 0.7].entries()) {
    positionOccupant(ball, hall, t, 10)
    positionOccupant(players[i], hall, t, 10)
    hall.group.updateMatrixWorld(true)

    const paddle = requiredFixture(players[i].group.getObjectByName('paddle'))

    expect(
      new Box3().setFromObject(paddle).distanceToPoint(ball.group.position),
    ).toBeLessThan(0.021)
  }
})

it('运球反弹到掌下，传球者送手，接球队员伸手，投篮出手后保持随球动作', async () => {
  const hall = await openHall()

  const team = hall.section!.visitors.filter(
    (p) => p.floor === 2 && p.play && !positionOccupant(p, hall, 0, 10).hidden,
  )

  const ball = requiredFixture(team.find((p) => p.kind === 'ball'))
  const players = team.filter((p) => p.kind === 'player')

  for (const [i, t] of [
    [0, 0.75],
    [1, 4.4],
    [2, 8.3],
  ] as const) {
    const player = players[i]

    positionOccupant(player, hall, t, 10)
    positionOccupant(ball, hall, t, 10)

    const arm = player.group.getObjectsByProperty('name', 'forearm')[1]

    expect(arm?.visible).toBe(true)

    const wrist = arm.localToWorld(new Vector3(0, -0.34, 0))
    const centre = ball.group.getWorldPosition(new Vector3())

    expect(wrist.distanceTo(centre)).toBeLessThan(0.16)
  }

  const at = (i: number, t: number) =>
    positionOccupant(players[i], hall, t, 10).detail

  expect(at(0, 3.1)).toBe('passingToTeammate')
  expect(at(1, 3.1)).toBe('readyToCatch')
  expect(at(2, 8.55)).toBe('shotFollowThrough')
})

it('每块场地独立轮换开练，同组球和人同时在场，力量架和垫区都有人实际训练', async () => {
  const hall = await openHall('autumn')
  const people = hall.section!.visitors.filter((p) => p.play)
  const groups: Record<string, typeof people> = {}

  for (const person of people) (groups[person.sessionId!] ??= []).push(person)

  expect(Object.keys(groups)).toHaveLength(24)
  expect(new Set(people.map((p) => p.id)).size).toBe(people.length)

  const used = new Set<string>(),
    rosters = new Set<string>(),
    actions = new Set<string>()

  for (let h = 7; h < 21; h += 0.25) {
    const present = []

    for (const [key, team] of Object.entries(groups)) {
      const poses = team.map((p) => positionOccupant(p, hall, h * 15, h))

      for (const squad of new Set(team.map((p) => p.squad))) {
        const group = poses.filter((_, i) => team[i].squad === squad)

        expect(new Set(group.map((p) => p.hidden)).size).toBe(1)
      }

      if (poses.every((p) => p.hidden)) continue

      used.add(key)
      present.push(key)
      for (const p of poses) if (!p.hidden) actions.add(p.detail ?? p.activity)
    }

    rosters.add(present.join())
  }

  expect(used.size).toBe(24)
  expect(rosters.size).toBeGreaterThan(10)
  expect(actions.has('benchPress')).toBe(true)
  expect(actions.has('matStretch')).toBe(true)
})

it('卧推过程中双手握杠，下降时横杆与支架立柱错开', async () => {
  const hall = await openHall('winter')
  const player = hall.section!.visitors.find((v) => v.barbell)!

  const hour = Array.from({ length: 26 }, (_, i) => 7 + i / 2).find(
    (h) => !positionOccupant(player, hall, 0, h).hidden,
  )!

  const bar = player.barbell!
  const start = bar.position.clone()

  let lowest = start.y,
    travel = 0

  for (let frame = 0; frame < 36; frame++) {
    positionOccupant(player, hall, frame / 10, hour)
    hall.group.updateMatrixWorld(true)
    lowest = Math.min(lowest, bar.position.y)
    travel = Math.max(
      travel,
      Math.hypot(bar.position.x - start.x, bar.position.z - start.z),
    )

    const hands = player.group.getObjectsByProperty('name', 'forearm')

    expect(hands).toHaveLength(2)
    for (const hand of hands) {
      const grip = bar.worldToLocal(hand.localToWorld(new Vector3(0, -0.34, 0)))

      expect(Math.hypot(grip.y, grip.z)).toBeLessThan(0.065)
    }
  }

  expect(start.y - lowest).toBeGreaterThan(0.2)
  expect(travel).toBeGreaterThan(0.12)
})

it('风雨操场的楼层卡能找到乒乓球、力量区和垫上训练区', async () => {
  const { facilityRows } =
    await import('@/components/cqupt-campus/data/facility-rows')

  const rows = facilityRows(
    {
      id: 'hall',
      kind: 'building',
      sportsFloors: ['table-tennis', 'basketball'],
    },
    {
      clock: '10:00',
      weekday: 4,
      dayType: 'workday',
      paused: false,
      night: false,
      following: false,
    },
    {
      lang: 'zh',
      words: (zh) => zh,
      floorLabel: (n) => String(n),
      selectedStops: [],
      control: (s) => s,
      hasSampleRoom: false,
      actions: [],
    },
  )

  expect(rows[0][1]).toMatch(/乒乓球.*力量.*垫/)
})

it('场次跨过高峰边界时，同一批人不会在整点突然清场', async () => {
  const { booked } =
    await import('@/components/cqupt-campus/world/sports/sports-practice')

  for (const h of [9, 12, 16])
    for (let i = 0; i < 80; i++) {
      const id = 'hall-' + i

      expect(booked(id, h - 1e-8, 'spring')).toBe(booked(id, h, 'spring'))
    }
})

it('同一球场换队训练，每次只有一组队员和一颗篮球', async () => {
  const hall = await openHall('autumn')
  const athletes = hall.section!.visitors.filter((p) => p.floor === 2 && p.play)
  const rosters = new Set<string>()

  for (let hour = 7; hour < 21; hour += 0.25) {
    const squad = athletes.filter(
      (p) =>
        p.sessionId === athletes[0].sessionId &&
        !positionOccupant(p, hall, hour * 15, hour).hidden,
    )

    if (!squad.length) continue

    expect(squad.filter((p) => p.kind === 'ball')).toHaveLength(1)

    const players = squad.filter((p) => p.kind === 'player')

    expect(players).toHaveLength(3)
    rosters.add(players.map((v) => v.id).join())
  }

  expect(rosters.size).toBeGreaterThan(1)
})

it('乒乓球每分之间有人准备发球，对面停拍，球和双方用同一时钟', async () => {
  const hall = await openHall('summer')

  const players = hall
    .section!.visitors.filter((p) => p.tableTennis)
    .slice(0, 3)

  const servers = new Set<number>()
  let hits = 0

  for (let i = 0; i < 400; i++) {
    const poses = players.map((p) => p.play!(i * 0.1, 10))
    const [a, b, ball] = poses

    if (ball.detail !== 'preparingServe') {
      if (ball.speed) hits++

      continue
    }

    const server = [a, b].findIndex((p) => p.detail === 'preparingServe')

    expect(server).toBeGreaterThanOrEqual(0)
    servers.add(server)
    expect(poses[1 - server].detail).toBe('receivingServe')
    expect(
      Math.hypot(ball.x - poses[server].x, ball.y - poses[server].y),
    ).toBeLessThan(1)
    expect(ball.altitude).toBeGreaterThanOrEqual(1.15)
  }

  expect(servers.size).toBe(2)
  expect(hits).toBeGreaterThan(200)
})

it('训练分组间歇时杠铃回到挂钩，垫上拉伸者也会放下手臂', async () => {
  const hall = await openHall('summer')
  const people = hall.section!.visitors

  for (const [label, task] of [
    ['力量训练者', 'restingBetweenSets'],
    ['热身学生', 'recoveringStretch'],
  ]) {
    const p = people.find((p) => p.name?.startsWith(label))!
    const poses = Array.from({ length: 251 }, (_, i) => p.play!(i / 10, 10))
    const paused = poses.filter((v) => v.detail === task)

    expect(paused.length).toBeGreaterThan(10)
    if (p.barbell) for (const v of paused) expect(v.handHeight).toBe(0.48)
  }
})
