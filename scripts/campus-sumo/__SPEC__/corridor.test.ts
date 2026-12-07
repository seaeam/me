import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { exportCorridor } from '../corridor'
import { collectDemand } from '../demand'

const geo = (name: string) =>
  JSON.parse(
    readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
  )

const campus = makeCampus(
  geo('campus'),
  readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
  geo('atlas'),
)

const actors = makeTraffic(campus)
const corridor = exportCorridor(campus, actors)

test('exports the surveyed school footway, its modelled entrance and both kerbs of the public stop', () => {
  const foot = campus.roads.find((r) => r.id === 'way/1164329073#1')!
  const school = campus.buildings.find((r) => r.id === 'way/483840017')!

  expect(corridor.nodes.schoolCrossing).toEqual(foot.points.at(-1))
  expect(corridor.nodes.schoolFoot).toEqual(foot.points[0])
  expect(corridor.door.building).toEqual(school.name)
  expect(corridor.stations.map((s) => s.id)).toEqual([32, 32])
  expect(corridor.stations[0].pose.x).toBeLessThan(corridor.stations[1].pose.x)
})

test('records the planned directional trips, crossing times and school doorway visits', () => {
  const demand = collectDemand(corridor, actors)

  expect(
    demand.vehicles.some(
      (v) =>
        v.actor.startsWith('shuttle-') &&
        v.from === 'north' &&
        v.to === 'south',
    ),
  ).toBe(true)
  expect(
    demand.vehicles.some((v) => v.from === 'west' || v.to === 'west'),
  ).toBe(true)
  expect(demand.vehicles.filter((v) => v.station === 32)).toHaveLength(4)
  expect(
    demand.vehicles
      .flatMap((v) => v.parking ?? [])
      .some((stop) => stop.name === '校医院停车区' && stop.duration === 18),
  ).toBe(true)
  expect(new Set(demand.walks.map((p) => p.site))).toEqual(
    new Set(['schoolCrossing', 'towerCrossing', 'door']),
  )
})

test('exports conflicting turn reservations from the production junction geometry', () => {
  const demand = collectDemand(corridor, actors)

  const bus = demand.vehicles.find(
    (v) => v.kind === 'shuttle' && v.from === 'north' && v.to === 'south',
  )!

  const turn = demand.vehicles.find(
    (v) => v.from === 'west' && v.to === 'north',
  )!

  const same = demand.vehicles.find(
    (v) => v !== bus && v.from === bus.from && v.to === bus.to,
  )!

  expect(demand.conflicts[demand.vehicles.indexOf(bus)]).toContain(
    demand.vehicles.indexOf(turn),
  )
  expect(demand.conflicts[demand.vehicles.indexOf(bus)]).not.toContain(
    demand.vehicles.indexOf(same),
  )
})
