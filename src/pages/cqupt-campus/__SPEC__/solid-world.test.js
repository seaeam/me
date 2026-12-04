// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { configure } from '../../post/components/factory-yard/platform'
import { makeProjection } from '../projection'
import { campusDay } from '../simulation'
import { visitFixture } from './visit-fixture'

vi.mock('three', async (original) => ({
  ...(await original()),
  WebGLRenderer: class {
    setClearColor() {}
    render() {}
    dispose() {}
  },
}))

async function makeWorld(actors, buildings = []) {
  configure({ colors: {}, locale: 'zh', present() {} })
  vi.stubGlobal('Path2D', class {})

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({})

  const model = {
    roads: [],
    buildings,
    monuments: [],
    fields: [],
    boundary: [
      [-10, -10],
      [10, -10],
      [10, 10],
      [-10, 10],
      [-10, -10],
    ],
    elevation: () => 0,
    terrainCells: () => [],
  }

  const projection = makeProjection()
  const { createWorld } = await import('../solid-world')

  const world = createWorld(
    document.createElement('canvas'),
    model,
    [],
    actors,
    projection,
  )

  return { world, projection }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('校园总览可见骑行中的自行车，近景和远景的前后车灯都随黄昏点亮', async () => {
  const pose = () => ({ x: 0, y: 0, h: 0, speed: 2, activity: 'cycling' })

  const { world, projection } = await makeWorld([
    { kind: 'cycle', id: 'cycle-1', pose },
  ])

  try {
    const clock = campusDay()
    const [bike] = world.items

    world.theme(new Proxy({}, { get: () => '#333333' }))
    world.update(0, 10)

    const colors = []

    for (const zoom of [0.6, 5]) {
      projection.camera.zoom = zoom
      projection.camera.updateProjectionMatrix()
      world.render(clock)
      expect(bike.group.visible).toBe(true)

      const visible = zoom < 1 ? bike.lite : bike.full

      expect(visible.visible).toBe(true)

      const lamps = visible.children.find((m) => m.userData.fill === 'lamp')

      expect(lamps).toBeDefined()
      lamps.geometry.computeBoundingBox()
      expect(lamps.geometry.boundingBox.min.x).toBeLessThan(-0.2)
      expect(lamps.geometry.boundingBox.max.x).toBeGreaterThan(0.4)
      colors.push(lamps.material.color)
    }

    const daylight = colors[0].getHex()

    clock.tick(8 * 15)
    world.render(clock)
    expect(colors[0].getHex()).not.toBe(daylight)
    expect(colors[1].getHex()).toBe(colors[0].getHex())
    bike.pose.hidden = true
    world.render(clock)
    expect(bike.group.visible).toBe(false)
  } finally {
    world.dispose()
  }
})

it('离开带亮窗的校园时释放渲染器，保留与小城共用的窗户材质', async () => {
  const { place } = visitFixture({ name: '中心食堂' })
  const { world } = await makeWorld([], [place])

  const { FILL } =
    await import('../../post/components/factory-yard/vendor/yard/theme')

  const { WebGLRenderer } = await import('three')
  const renderer = vi.spyOn(WebGLRenderer.prototype, 'dispose')
  const lit = vi.spyOn(FILL.window, 'dispose')
  const dark = vi.spyOn(FILL.glass, 'dispose')

  world.dispose()

  expect(renderer).toHaveBeenCalledOnce()
  expect(lit).not.toHaveBeenCalled()
  expect(dark).not.toHaveBeenCalled()
})
