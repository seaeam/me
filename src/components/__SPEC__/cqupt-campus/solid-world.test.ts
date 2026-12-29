// @vitest-environment jsdom
import type {
  CampusBuilding,
  CampusModel,
  Elevation,
  TerrainCell,
} from '@/components/cqupt-campus/kernel/model-types'
import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import { campusFixture, fieldFixture } from './model-fixture'
import { actorLabels } from './traffic-fixture'
import { afterEach, expect, it, vi } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeProjection } from '@/components/cqupt-campus/kernel/projection'
import { campusDay } from '@/components/cqupt-campus/sim/simulation'
import { isBuilding } from '@/components/cqupt-campus/renderer/scene-types'
import { requiredFixture } from './required-fixture'
import { visitFixture } from './visit-fixture'

const { TestRenderer } = vi.hoisted(() => ({
  TestRenderer: class {
    setClearColor() {}
    render() {}
    getContext() {
      return { isContextLost: () => false }
    }
    dispose() {}
  },
}))

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: TestRenderer,
}))

type TestActor = Omit<CampusActor, keyof typeof actorLabels> &
  Partial<typeof actorLabels>

function terrainCell(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  elevation: Elevation,
): TerrainCell {
  return [
    [x0, y0, elevation(x0, y0)],
    [x1, y0, elevation(x1, y0)],
    [x1, y1, elevation(x1, y1)],
    [x0, y1, elevation(x0, y1)],
  ]
}

async function makeWorld(
  actors: TestActor[],
  buildings: CampusBuilding[] = [],
  cover: string[] = [],
  terrain: Partial<CampusModel> = {},
) {
  configure({
    colors: { '--ink': '#333333' },
    locale: 'zh',
    present() {},
    textureCanvas: () => document.createElement('canvas'),
  })
  vi.stubGlobal('Path2D', class {})

  vi.mocked(vi.spyOn(HTMLCanvasElement.prototype, 'getContext'), {
    partial: true,
  }).mockReturnValue({
    measureText: (s: string) => ({ width: s.length * 40 }) as TextMetrics,
    isPointInStroke: () => false,
    fillText() {},
    clearRect() {},
  })

  const model = campusFixture({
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
    ...terrain,
  })

  const projection = makeProjection()

  const { createWorld } =
    await import('@/components/cqupt-campus/renderer/solid-world')

  const world = createWorld(
    document.createElement('canvas'),
    model,
    cover,
    actors.map((actor) => ({ ...actorLabels, ...actor })),
    projection,
  )

  return { world, projection }
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('Safari 在编译中丢失绘图上下文后可以重绘，并保留其他渲染异常', async () => {
  const { world } = await makeWorld([])
  const clock = campusDay()
  const { WebGLRenderer } = await import('three')
  const render = vi.spyOn(WebGLRenderer.prototype, 'render')

  const isContextLost = vi
    .fn()
    .mockReturnValueOnce(true)
    .mockReturnValueOnce(false)

  vi.spyOn(TestRenderer.prototype, 'getContext').mockReturnValue({
    isContextLost,
  })

  const failure = new TypeError('shaderSource requires a WebGLShader')

  const fail = () => {
    throw failure
  }

  try {
    render.mockImplementationOnce(fail)
    expect(() => world.render(clock, null)).not.toThrow()
    expect(() => world.render(clock, null)).not.toThrow()
    render.mockImplementationOnce(fail)
    expect(() => world.render(clock, null)).toThrow(failure)
  } finally {
    world.dispose()
  }
})

it.each([
  ['shuttle', 3],
  ['van', 1.5],
  ['car', 1],
  ['cycle', 0.35],
  ['student', 0],
  ['runner', 0],
  ['ball', 0.05],
])('%s 的中心出了画面，露出的部分仍可点选', async (kind, overhang) => {
  const pose = () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'waiting' })
  const { world, projection } = await makeWorld([{ kind, id: kind, pose }])
  const { camera } = projection
  const clock = campusDay()
  const [actor] = world.items

  try {
    camera.left = camera.bottom = -4
    camera.right = camera.top = 4
    camera.zoom = 2
    camera.updateProjectionMatrix()
    world.update(0, 10)
    actor.group.parent!.updateMatrixWorld(true)

    // Vehicles enter nose first. For people, the head enters before the feet.
    const x = overhang ? 2 + overhang : 0
    const y = overhang ? actor.group.position.y + 0.5 : 3

    camera.position.set(x, y, 30)
    camera.lookAt(x, y, 0)
    world.render(clock, null)
    expect(actor.group.visible).toBe(true)

    let hit

    for (let px = 1; px < 80 && !hit; px += 2)
      for (let py = 1; py < 80 && !hit; py += 2)
        hit = world.hit(px, py, 80, 80) === actor

    expect(hit).toBe(true)

    camera.position.x += 25
    world.render(clock, null)
    expect(actor.group.visible).toBe(false)
  } finally {
    world.dispose()
  }
})

it.each(['student', 'player', 'ball', 'shuttle', 'van', 'car', 'cycle'])(
  '%s 能在下沉场地里被直接点选，点一旁的空地仍能选中场地',
  async (kind) => {
    const xs = [-9, -3, 3, 9]

    const elevation: Elevation = (x, z) =>
      (Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 3) * 2) / 3

    const field = fieldFixture({
      id: 'court',
      kind: 'sport',
      use: 'basketball',
      center: [0, 0],
      box: { minX: -9, maxX: 9, minY: -9, maxY: 9 },
      rings: [
        [
          [-9, -9],
          [9, -9],
          [9, 9],
          [-9, 9],
          [-9, -9],
        ],
      ],
    })

    const cells: TerrainCell[] = []

    for (const [i, x] of xs.slice(1).entries())
      for (const [j, z] of xs.slice(1).entries())
        cells.push(terrainCell(xs[i], xs[j], x, z, elevation))

    const pose = () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'waiting' })

    const {
      world,
      projection: { camera },
    } = await makeWorld([{ kind, id: kind, pose }], [], [], {
      fields: [field],
      elevation,
      terrainCells: () => cells,
    })

    try {
      camera.left = camera.bottom = -20
      camera.right = camera.top = 20
      camera.zoom = 2
      camera.position.set(0, 30, 0)
      camera.up.set(0, 0, -1)
      camera.lookAt(0, 0, 0)
      camera.updateProjectionMatrix()
      world.update(0, 10)
      world.items[0].group.parent!.updateMatrixWorld(true)
      world.render(campusDay(), null)

      // Aim at the bike's saddle. Its frame has open space at the pivot.
      const x = kind === 'cycle' ? 48.5 : 50

      expect(world.hit(x, 50, 100, 100)?.place.id).toBe(kind)
      expect(world.hit(50, 75, 100, 100)?.place).toBe(field)
      expect(world.hit(50, 98, 100, 100)).toBeNull()
    } finally {
      world.dispose()
    }
  },
)

it('离开带亮窗的校园时释放渲染器，保留与小城共用的窗户材质', async () => {
  const { place } = visitFixture({ name: '中心食堂' })
  const { world } = await makeWorld([], [place])

  const { FILL } =
    await import('@/pages/post/components/factory-yard/vendor/yard/theme')

  const { WebGLRenderer } = await import('three')
  const renderer = vi.spyOn(WebGLRenderer.prototype, 'dispose')
  const lit = vi.spyOn(FILL.window, 'dispose')
  const dark = vi.spyOn(FILL.glass, 'dispose')

  world.dispose()

  expect(renderer).toHaveBeenCalledOnce()
  expect(lit).not.toHaveBeenCalled()
  expect(dark).not.toHaveBeenCalled()
})

it('跟随学生穿过门槛后，剖开的门厅内还能看到同一人休息和离开', async () => {
  const { visitor: student, place } = visitFixture()
  const door = student.visit

  const guide = {
    ...student,
    id: 'reserved-visit',
    pose: () => ({ ...student.pose(0), hidden: true }),
  }

  const guest = {
    kind: 'student',
    id: 'returning-guest',
    pose: (t: number) => {
      const offset = Math.min(1, t)
      const [x, y] = door.local(0, offset)

      return {
        x,
        y,
        h: 0,
        speed: 0,
        entrance: place.id,
        indoor: place.id,
        entranceDistance: door.gate + offset,
        hidden: t >= 1 && t < 2,
        activity: t < 1 ? 'enter' : t < 2 ? 'arrived' : 'leave',
      }
    },
  }

  const { world } = await makeWorld([guide, guest], [place])

  try {
    world.update(0, 10)

    const item = world.items[1]

    world.setSelected(item)
    world.update(1.2, 10.08)
    expect(item.pose!.hidden).toBeFalsy()
    expect(item.pose!.activity).toBe('arrived')
    expect(item.building!.place).toBe(place)
    world.update(2.2, 10 + 2.2 / 15)
    expect(item.pose!.activity).toBe('leave')
  } finally {
    world.dispose()
  }
})

it('剖面开放时可跟随楼梯访客，闭馆时按营业状态结束显示', async () => {
  const { place } = visitFixture({ name: '老图书馆' })
  const { world } = await makeWorld([], [place])

  const b = requiredFixture(
    world.places.filter(isBuilding).find((o) => o.place === place),
  )

  const day = campusDay()

  try {
    day.tick((21.8 - day.hour()) * 15)
    world.setSelected(b)
    world.prepare(day, null)

    const guest = world.indoorActor(place.id + '-stairs')!

    world.setSelected(guest)

    const previous = guest.group.position.clone()

    day.tick(0.25)
    world.prepare(day, null)
    expect(['ascending', 'descending']).toContain(guest.pose.activity)
    expect(guest.group.position.distanceTo(previous)).toBeGreaterThan(0.03)
    day.tick((22.02 - day.hour()) * 15)
    world.prepare(day, null)
    expect(guest.pose).toMatchObject({
      activity: 'closed',
      hidden: true,
      speed: 0,
    })
    expect(guest.group.visible).toBe(false)
  } finally {
    world.dispose()
  }
})
