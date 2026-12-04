// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

const { roomInterior } = await import('../room-interior')
const { hallRoomSizes } = await import('../residence-room')

it('明理苑六人间把四个上铺和两个下铺分放在通道两侧，保留六个桌位与独立卫浴', () => {
  const ring = [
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
      { place: { name, rings: [ring] }, base: 0 },
      'dorm',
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

  const ring = [
    [0, 0],
    [8.8, 0],
    [8.8, 7.9],
    [0, 7.9],
    [0, 0],
  ]

  const room = roomInterior(
    { place: { name: '明理苑2舍', rings: [ring] }, base: 0 },
    'dorm',
  )

  const solids = []

  room.furniture.updateMatrixWorld(true)
  room.furniture.traverse((mesh) => {
    if (mesh.isMesh && !mesh.isLineSegments2) solids.push(mesh)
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
      stand.intersectObjects(solids).map((hit) => hit.object.parent.name),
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
            ray.intersectObjects(solids).map((hit) => hit.object.parent.name),
          ).toEqual([])
        }
      }
    }
  }
})

it('明理苑一舍的真实轮廓在首层饮水、洗衣设施旁仍能布置六人寝室', async () => {
  const { readFileSync } = await import('node:fs')
  const { makeCampus } = await import('../model')
  const { makeBuilding, openSection } = await import('../architecture')
  const { makeTraffic } = await import('../simulation')

  const data = (name) =>
    JSON.parse(
      readFileSync('public/media/cqupt-campus/' + name + '.geojson', 'utf8'),
    )

  const campus = makeCampus(
    data('campus'),
    readFileSync('src/pages/cqupt-campus/terrain.csv', 'utf8'),
    data('atlas'),
  )

  const place = campus.buildings.find((p) => p.name === '明理苑1舍')
  const visit = makeTraffic(campus).find((a) => a.visit?.place === place)?.visit
  const building = makeBuilding(place, campus.elevation, visit)

  openSection(building, true)

  const ground = building.section.floors[0]

  expect(building.section.services).toEqual(['water', 'laundry'])
  expect(ground.getObjectByName('loft-desks')).toBeDefined()
  expect(ground.getObjectByName('ensuite')).toBeDefined()
})
