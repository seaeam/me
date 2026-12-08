// @vitest-environment jsdom
import { buildingFixture } from './visit-fixture'
import type { Object3D } from 'three'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import { requiredFixture } from './required-fixture'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const { roomInterior } =
  await import('@/components/cqupt-campus/world/buildings/room-interior')

const { hallRoomSizes } =
  await import('@/components/cqupt-campus/world/interiors/residence-room')

it.each([
  ['知行苑5舍', 4, 'shared-study-table'],
  ['知行苑7舍', 6, 'loft-desks'],
  ['知行苑8舍', 6, 'loft-desks'],
])(
  '%s 的示例房间按迎新实拍区分合用长桌、上床下桌和卫浴',
  (name, size, desk) => {
    const ring: Coordinate[] = [
      [0, 0],
      [9, 0],
      [9, 8.8],
      [0, 8.8],
      [0, 0],
    ]

    const room = roomInterior(
      {
        place: buildingFixture({ name, rings: [ring] }),
        base: 0,
        roof: 3,
        levels: 1,
      },
      'dorm',
      undefined,
      undefined,
    )

    expect(room.seats).toHaveLength(size)
    expect(room.beds.size).toBe(size)
    expect(room.furniture.getObjectByName(desk)).toBeDefined()
    expect(Boolean(room.furniture.getObjectByName('ensuite'))).toBe(size === 6)
    expect(Boolean(room.furniture.getObjectByName('wash-balcony'))).toBe(
      size === 6,
    )
    expect(
      [...room.beds.values()].filter((bed) => bed.foot[2] < 1),
    ).toHaveLength(2)
  },
)

it('明理苑六人间把四个上铺和两个下铺分放在通道两侧，保留六个桌位与独立卫浴', () => {
  const ring: Coordinate[] = [
    [0, 0],
    [8.8, 0],
    [8.8, 7.9],
    [0, 7.9],
    [0, 0],
  ]

  for (let i = 1; i <= 9; i++) {
    const name = '明理苑' + i + '舍'

    expect(hallRoomSizes[name]).toEqual([6])

    const room = roomInterior(
      {
        place: buildingFixture({ name, rings: [ring] }),
        base: 0,
        roof: 3,
        levels: 1,
      },
      'dorm',
      undefined,
      undefined,
    )

    const beds = [...room.beds.values()]

    expect(beds.filter((b) => b.foot[2] > 1)).toHaveLength(4)
    expect(beds.filter((b) => b.foot[2] < 1)).toHaveLength(2)
    expect(new Set(beds.map((b) => b.foot[0])).size).toBe(2)
    expect(room.seats).toHaveLength(6)
    expect(room.furniture.getObjectByName('loft-desks')).toBeDefined()
    expect(room.furniture.getObjectByName('study-cubbies')).toBeDefined()
    expect(room.furniture.getObjectByName('ensuite')).toBeDefined()
  }
})

it('明理苑每个桌位起身后都能沿中间过道走到自己的床梯旁', async () => {
  const { Raycaster, Vector3 } = await import('three')

  const ring: Coordinate[] = [
    [0, 0],
    [8.8, 0],
    [8.8, 7.9],
    [0, 7.9],
    [0, 0],
  ]

  const room = roomInterior(
    {
      place: buildingFixture({ name: '明理苑2舍', rings: [ring] }),
      base: 0,
      roof: 3,
      levels: 1,
    },
    'dorm',
    undefined,
    undefined,
  )

  const solids: Object3D[] = []

  room.furniture.updateMatrixWorld(true)
  room.furniture.traverse((mesh) => {
    if (
      'isMesh' in mesh &&
      mesh.isMesh &&
      !('isLineSegments2' in mesh && mesh.isLineSegments2)
    )
      solids.push(mesh)
  })
  for (const [seat, bed] of room.beds) {
    const stand = new Raycaster(
      new Vector3(
        seat[0] + 0.16 * Math.cos(seat[2]),
        1.25,
        seat[1] + 0.16 * Math.sin(seat[2]),
      ),
      new Vector3(0, 1, 0),
      0,
      0.57,
    )

    expect(
      stand.intersectObjects(solids).map((hit) => hit.object.parent!.name),
    ).toEqual([])

    const steps = [seat, ...bed.approach]

    for (const [i, to] of steps.slice(1).entries()) {
      const [x, y] = steps[i]
      const direction = new Vector3(to[0] - x, 0, to[1] - y)
      const distance = direction.length()

      if (distance < 0.01) continue

      direction.normalize()
      for (const height of [0.75, 1.52]) {
        for (const side of [-0.18, 0.18]) {
          const eye = new Vector3(
            x - direction.z * side,
            height,
            y + direction.x * side,
          )

          const ray = new Raycaster(eye, direction, 0, distance)

          expect(
            ray.intersectObjects(solids).map((hit) => hit.object.parent!.name),
          ).toEqual([])
        }
      }
    }
  }
})

it('明理苑一舍的真实轮廓在首层饮水、洗衣设施旁仍能布置六人寝室', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const data = (name: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const place = requiredFixture(
    campus.buildings.find((p) => p.name === '明理苑1舍'),
  )

  const visit = makeTraffic(campus).find((a) => a.visit?.place === place)?.visit
  const building = makeBuilding(place, campus.elevation, visit)

  openSection(building, true)

  const ground = building.section!.floors[0]

  expect(building.section!.services).toEqual(['water', 'laundry'])
  expect(ground.getObjectByName('loft-desks')).toBeDefined()
  expect(ground.getObjectByName('ensuite')).toBeDefined()
})

it.each([
  ['知行苑5舍', 'shared-washroom', 'shared-study-table'],
  ['知行苑7舍', 'wash-balcony', 'loft-desks'],
  ['知行苑8舍', 'wash-balcony', 'loft-desks'],
])('%s 的真实轮廓每层都容得下示例寝室与卫浴', async (name, washroom, desk) => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('@/components/cqupt-campus/kernel/model')

  const { makeBuilding, openSection } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const { makeTraffic } =
    await import('@/components/cqupt-campus/sim/simulation')

  const data = (n: string) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + n + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const place = requiredFixture(campus.buildings.find((p) => p.name === name))
  const visit = makeTraffic(campus).find((a) => a.visit?.place === place)?.visit
  const building = makeBuilding(place, campus.elevation, visit)

  openSection(building, true)
  for (const floor of building.section!.floors) {
    expect(floor.getObjectByName(washroom)).toBeDefined()
    expect(floor.getObjectByName(desk)).toBeDefined()
  }
})

it.each([
  ['兴业苑2舍', 6],
  ['兴业苑3舍', 6],
  ['宁静苑9舍', 4],
])('%s 的示例寝室按建档床位数配桌，通往外墙的洗衣阳台', (name, size) => {
  // One room on either side of a through corridor.
  const ring: Coordinate[] = [
    [0, 0],
    [19, 0],
    [19, 16.5],
    [0, 16.5],
    [0, 0],
  ]

  const room = roomInterior(
    {
      place: buildingFixture({ name, rings: [ring] }),
      base: 0,
      roof: 3,
      levels: 1,
    },
    'dorm',
    undefined,
    undefined,
  )

  expect(hallRoomSizes[name]).toEqual([size])
  expect(room.seats).toHaveLength(6 * size)
  expect(room.beds.size).toBe(room.seats.length)
  expect([...room.beds.values()].filter((b) => b.foot[2] > 1)).toHaveLength(24)
  for (const [seat, bed] of room.beds) {
    const wall = seat[1] < 8.25 ? 0 : 16.5

    // The foot of each bed points towards the room door and the corridor.
    expect(Math.sign(Math.sin(bed.h))).toBe(wall === 0 ? 1 : -1)
    expect(Math.abs(bed.foot[1] - wall)).toBeLessThan(6.8)
  }

  for (const part of ['loft-desks', 'ensuite', 'wash-balcony'])
    expect(room.furniture.getObjectByName(part)).toBeDefined()
})

it.each(['兴业苑2舍', '宁静苑9舍'])(
  '%s 可从走廊沿中间过道进阳台，再转入独立卫浴',
  async (name) => {
    const { Raycaster, Vector3 } = await import('three')

    const ring: Coordinate[] = [
      [0, 0],
      [19, 0],
      [19, 16.5],
      [0, 16.5],
      [0, 0],
    ]

    const room = roomInterior(
      {
        place: buildingFixture({ name, rings: [ring] }),
        base: 0,
        roof: 3,
        levels: 1,
      },
      'dorm',
      undefined,
      undefined,
    )

    const solids: Object3D[] = []

    room.furniture.updateMatrixWorld(true)
    room.furniture.traverse((o) => {
      if (
        'isMesh' in o &&
        o.isMesh &&
        !('isLineSegments2' in o && o.isLineSegments2)
      )
        solids.push(o)
    })

    // Derive each room centre from the four loft mattresses. Check both banks
    // at waist level with shoulder clearance on either side of the centreline.
    const beds = [...room.beds.values()]

    for (let i = 0; i < beds.length; i += hallRoomSizes[name]![0]) {
      const upper = beds
        .slice(i, i + hallRoomSizes[name]![0])
        .filter((b) => b.foot[2] > 1)

      const x = upper.reduce((sum, b) => sum + b.foot[0], 0) / 4
      const sign = Math.sign(Math.sin(upper[0].h))
      const back = sign > 0 ? 0.16 : 16.34

      for (const offset of [-0.18, 0.18]) {
        const aisle = new Raycaster(
          new Vector3(x + offset, 1.0, 8.25),
          new Vector3(0, 0, -sign),
          0,
          Math.abs(8.25 - back) - 0.8,
        )

        const bathroom = new Raycaster(
          new Vector3(x, 1.0, back + (0.84 + offset) * sign),
          new Vector3(-sign, 0, 0),
          0,
          1.35,
        )

        for (const ray of [aisle, bathroom])
          expect(
            ray.intersectObjects(solids).map((hit) => hit.object.parent!.name),
          ).toEqual([])
      }
    }
  },
)
