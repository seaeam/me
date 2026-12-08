import type { Traveller } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { expect, it } from 'vitest'
import { gateAdmission } from '@/components/cqupt-campus/sim/traffic/gate-admission'
import { throughService } from '@/components/cqupt-campus/sim/traffic/motor-traffic'

it('提前给即将在站台起步的校车留出路口，能在它到达前通过的车照常进场', () => {
  const station = {
    station: { id: 6, name: '站', english: 'Stop', center: [40, 0] },
    number: 1,
    along: 40,
  }

  const crossing = { key: '路口', distance: 95 }

  const road = {
    length: 160,
    at: (x: number) => ({ x, y: 0, h: 0 }),
    junctions: [crossing],
    stations: [station],
  }

  const drive = throughService(road, road, 5, 7)
  const parked = drive(drive.runs[0].stops[0].arrival + 1)

  const bus: Traveller = {
    clock: 0,
    offset: [0, 0],
    waited: 0,
    actor: {
      id: 'bus',
      kind: 'shuttle',
      cruise: 5,
      name: '校车',
      english: 'Bus',
      mobile: true,
      pose: drive,
    },
    pose: parked,
    size: [5.75, 1.38],
  }

  const admit = gateAdmission([bus], () => true, [2.2, 1.02])

  const approaching = (distance: number): Traveller => ({
    ...bus,
    actor: {
      ...bus.actor,
      kind: 'car',
      path: { ...road, junctions: [{ key: '路口', distance }] },
      cruise: 5,
    },
    size: [2.2, 1.02],
  })

  expect(parked.waiting).toBe(true)
  expect(admit(approaching(15), 0)).toBe(true)
  expect(admit(approaching(90), 1)).toBe(false)
  expect(admit(approaching(220), 2)).toBe(true)
})
