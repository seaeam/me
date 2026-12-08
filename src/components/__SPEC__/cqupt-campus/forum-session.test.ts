// @vitest-environment jsdom
import { readCampusGeometry } from './read-campus-geometry'
import assert from 'node:assert/strict'
import type { SectionOccupant } from '@/components/cqupt-campus/world/buildings/section-occupant'
import { readFileSync } from 'node:fs'
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { placeName } from '@/components/cqupt-campus/data/landmarks'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import {
  makeTraffic,
  selectionStatus,
} from '@/components/cqupt-campus/sim/simulation'
import { positionOccupant } from '@/components/cqupt-campus/world/buildings/indoor-occupants'

configure({ colors: {}, locale: 'zh', present() {} })

it('讲座听众坐在各排面向讲台，分批走下台阶，晚上和周末空场', async () => {
  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const campus = makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
  )

  const place = campus.buildings.find((p) => p.name === '通信学院和逸夫楼')!
  const visit = makeTraffic(campus).find((a) => a.visit?.place === place)?.visit
  const b = makeBuilding(place, campus.elevation, visit)

  openSection(b, true)
  assert(b.section)
  b.group.updateMatrixWorld(true)

  const floor = b.section.floors[0]
  const audience = b.section.visitors.filter((p) => p.name?.startsWith('听众 '))
  const host = b.section.visitors.find((p) => p.name === '报告人')!

  expect(audience.length).toBeGreaterThanOrEqual(10)
  expect(host).toBeDefined()

  const at = (person: SectionOccupant, hour: number) =>
    positionOccupant(person, b, 12, hour)

  const ray = new Raycaster()

  const height = (name: string, x: number, y: number) => {
    ray.set(new Vector3(x, b.base + 4, y), new Vector3(0, -1, 0))

    const hits = ray.intersectObjects(
      floor.getObjectByName(name)!.children.filter((o) => o.userData.fill),
    )

    return (hits[0]?.point.y ?? b.base) - b.base
  }

  const presenter = at(host, 10)

  expect(presenter.activity).toBe('presenting')
  expect(host.group.position.y - b.base).toBeCloseTo(
    height('lecture-stage', presenter.x, presenter.y),
  )
  for (const person of audience) {
    const p = at(person, 10.5)

    expect(p.activity).toBe('inAudience')
    expect(
      selectionStatus({ id: 'guest', kind: 'student' }, p.activity, 'zh'),
    ).toBe('听报告')
    expect(person.group.visible).toBe(true)

    const chair = height('lecture-seats', p.x, p.y)
    const tier = height('forum-tiers', p.x, p.y)

    expect(chair - tier).toBeCloseTo(0.48, 2)
    expect(person.group.position.y - b.base).toBeCloseTo(
      chair - (0.86 - 0.07),
      2,
    )

    const direction = Math.atan2(presenter.y - p.y, presenter.x - p.x)

    expect(Math.cos(direction + person.group.rotation.y)).toBeGreaterThan(0.92)
  }

  const states = new Set()
  const departed = new Set()

  for (let tick = 0; tick < 18 * 8; tick++) {
    const visible = []

    for (const person of [host, ...audience]) {
      const p = at(person, 11.5 + tick / (8 * 15))

      if (p.hidden) {
        departed.add(person)
        continue
      }

      for (const q of visible)
        expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(0.53)

      visible.push(p)
      if (p.speed === 0) continue

      states.add(person)
      expect(p.destination).toBe('报告厅出口')
      expect(placeName({ name: p.destination }, 'en')).toBe('Hall exit')

      const arriving = at(person, 10 - tick / (8 * 15))

      expect(arriving.x).toBeCloseTo(p.x)
      expect(arriving.returning).toBe(true)
      expect(arriving.destination).toBe(person === host ? '演讲台' : '听众席')
      expect(placeName({ name: arriving.destination }, 'en')).toBe(
        person === host ? 'Lectern' : 'Audience seats',
      )
      expect(p.route!.at(p.distance!).x).toBeCloseTo(p.x)

      const h = person.group.position.y - b.base

      expect(height('lecture-tables', p.x, p.y)).toBe(0)
      if (person !== host)
        expect(Math.abs(height('forum-tiers', p.x, p.y) - h)).toBeLessThan(
          0.151,
        )
    }
  }

  expect(states.size).toBe(audience.length + 1)
  expect(departed.size).toBe(states.size)
  for (const person of [host, ...audience]) {
    for (const civil of [4, 13, 19, 24 + 10])
      expect(at(person, civil).hidden).toBeTruthy()

    expect(at(person, 15.25).hidden).toBeFalsy()
  }
})

it('逸夫楼每场讲座共用预约，跨日换场次和听众，重复打开同一世界仍可复现', async () => {
  const { forumParticipants } =
    await import('@/components/cqupt-campus/sim/activities/forum-session')

  const { forumFurniture, forumDepth } =
    await import('@/components/cqupt-campus/world/interiors/yifu-forum')

  const agendaKey = (seed: string, date: number) => {
    const seats: Parameters<typeof forumFurniture>[0] = []

    forumFurniture(seats)

    const [host, ...listeners] = forumParticipants(
      seats,
      (x, y) => [x, y],
      0,
      -forumDepth / 2,
      seed,
    )

    return Array.from({ length: 44 }, (_, i) => {
      const civil = date * 24 + 7 + i / 4
      const speaking = host.play(12, civil).activity === 'presenting'

      const attending = listeners.filter(
        (p) => p.play(12, civil).activity === 'inAudience',
      ).length

      return [speaking, attending]
    })
  }

  const day = agendaKey('town', 0)

  expect(day).toEqual(agendaKey('town', 0))
  expect(day).not.toEqual(agendaKey('winter', 0))

  const week = [0, 3, 4, 5, 6].map((d) => JSON.stringify(agendaKey('town', d)))

  expect(new Set(week).size).toBeGreaterThan(2)
})
