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

async function openHall() {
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

  expect(participants.filter((p) => p.floor === 1).length).toBe(3)
  expect(participants.filter((p) => p.floor === 2).length).toBe(4)

  const balls = participants.filter((p) => p.kind === 'ball')

  expect(balls.length).toBe(2)

  const [ping, basketball] = balls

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
  const team = hall.section!.visitors.filter((p) => p.floor === 2 && p.play)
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
