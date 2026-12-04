// @vitest-environment jsdom
import { Raycaster, Vector3 } from 'three'
import { expect, it } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'

configure({ colors: {}, locale: 'zh', present() {} })

it('阅览桌两侧各有两个朝向桌面的座位，书架前和桌子两端可以通行', async () => {
  const { roomInterior } = await import('../room-interior')

  const footprint = [
    [0, 0],
    [6.2, 0],
    [6.2, 6],
    [0, 6],
    [0, 0],
  ]

  const { furniture, seats } = roomInterior(
    { place: { rings: [footprint] }, base: 0 },
    'reading',
  )

  expect(seats).toHaveLength(4)
  furniture.updateMatrixWorld(true)

  const meshes = []

  furniture.traverse((o) => {
    if (o.isMesh && o.userData.fill) meshes.push(o)
  })

  function height(x, y) {
    const ray = new Raycaster(new Vector3(x, 4, y), new Vector3(0, -1, 0))

    return ray.intersectObjects(meshes, false)[0]?.point.y ?? 0
  }

  const towards = seats.filter(([, , h]) => Math.sin(h) > 0)

  expect(towards).toHaveLength(2)
  for (const [x, y, h] of seats) {
    expect(height(x, y)).toBeCloseTo(0.45)
    expect(height(x, y + Math.sin(h) * 0.68)).toBeGreaterThan(0.7)
  }

  const front = towards[0][1]

  for (let x = 1; x < 5; x += 0.2)
    for (let offset = 0.25; offset < 1.25; offset += 0.1)
      expect(height(x, front - offset)).toBe(0)

  for (const x of [1, 5.1])
    for (let y = front; y < front + 2; y += 0.2) expect(height(x, y)).toBe(0)
})
