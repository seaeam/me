// @vitest-environment jsdom
import assert from 'node:assert/strict'
import {
  Mesh,
  MeshBasicMaterial,
  InstancedMesh,
  InstancedBufferAttribute,
  type Object3D,
} from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type {
  CampusBuilding,
  CampusModel,
  CampusPlaza,
  Elevation,
  TerrainCell,
} from '@/components/cqupt-campus/kernel/model-types'
import type { CampusActor } from '@/components/cqupt-campus/sim/traffic/actor-types'
import {
  isBuilding,
  type MobileItem,
  type SceneDay,
} from '@/components/cqupt-campus/renderer/scene-types'
import { campusFixture, fieldFixture } from './model-fixture'
import { actorLabels } from './traffic-fixture'
import { meshFixture } from './mesh-fixture'
import { requiredFixture } from './required-fixture'
import { afterEach, expect, it, vi } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeProjection } from '@/components/cqupt-campus/kernel/projection'
import { campusDay } from '@/components/cqupt-campus/sim/simulation'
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

it('远景使用简模，近看和首次选中时才挂载同一人的可动关节', async () => {
  const pose = () => ({ x: 0, y: 0, h: 0, speed: 1, activity: 'walking' })

  const { world, projection } = await makeWorld([
    { kind: 'student', id: 'student-1', pose },
    { kind: 'rider', id: 'rider-2', pose },
  ])

  const [student, rider] = world.items
  const clock = campusDay()
  const { camera } = projection

  try {
    camera.left = camera.bottom = -15
    camera.right = camera.top = 15
    camera.updateProjectionMatrix()
    world.update(0, 10)
    world.render(clock, null)
    expect(student.group.getObjectByName('armL')).toBeUndefined()
    expect(rider.group.getObjectByName('armL')).toBeUndefined()
    expect(student.lite!.visible).toBe(true)

    world.setSelected(rider)

    const arm = rider.group.getObjectByName('armL')

    expect(arm).toBeDefined()
    world.render(clock, null)
    expect(rider.lite!.visible).toBe(false)
    world.setSelected(null)
    world.render(clock, null)
    expect(rider.full.visible).toBe(false)

    camera.zoom = 5
    camera.updateProjectionMatrix()
    world.render(clock, null)
    expect(student.group.getObjectByName('armL')).toBeDefined()
    expect(rider.group.getObjectByName('armL')).toBe(arm)
    expect(rider.full.visible).toBe(true)
    expect(student.lite!.visible).toBe(false)
  } finally {
    world.dispose()
  }
})

it('同装束的远景学生合批绘制，淡出与切换选中对象时恢复单独材质', async () => {
  const { Matrix4 } = await import('three')

  const actors = [-2, 2].map((x) => ({
    kind: 'student',
    id: 'student-' + x,
    matchSide: 1,
    pose: () => ({ x, y: 0, h: 0.4, speed: 1, activity: 'walking' }),
  }))

  const { world, projection } = await makeWorld(actors)
  const [left, right] = world.items
  const released = vi.fn()
  const clock = campusDay()
  const { camera } = projection

  try {
    camera.left = camera.bottom = -15
    camera.right = camera.top = 15
    camera.updateProjectionMatrix()
    world.update(0, 10)
    world.render(clock, null)

    const fill = left.lite!.children.find((node) => node.userData.fill)

    assert(fill instanceof Mesh)

    const batch = left.group.parent!.children.find(
      (node) =>
        node instanceof InstancedMesh && node.geometry === fill.geometry,
    )

    expect(batch).toBeDefined()
    assert(batch instanceof InstancedMesh)
    expect(batch.count).toBe(2)

    const drawn = new Matrix4()

    batch.getMatrixAt(0, drawn)
    for (const [index, value] of left.group.matrix.elements.entries())
      expect(drawn.elements[index]).toBeCloseTo(value, 5)

    expect(camera.layers.test(fill.layers)).toBe(false)

    const outline = left.lite!.children.find((node) => node.userData.line)

    assert(outline instanceof LineSegments2)

    const strokes = left.group.parent!.children.find(
      (node) =>
        node.name === 'crowd-outlines' &&
        node.userData.line === outline.userData.line,
    )

    assert(strokes instanceof LineSegments2)
    expect(camera.layers.test(outline.layers)).toBe(false)
    expect(strokes.geometry.instanceCount).toBe(
      outline.geometry.instanceCount * 2,
    )

    const matrices = strokes.geometry.getAttribute('walkerMatrix')

    assert(matrices instanceof InstancedBufferAttribute)
    expect(matrices.meshPerAttribute).toBe(outline.geometry.instanceCount)
    for (const [i, value] of left.group.matrix.elements.entries())
      expect(
        strokes.geometry.getAttribute('walkerMatrix').array[i],
      ).toBeCloseTo(value, 5)

    left.pose!.opacity = 0.5
    world.render(clock, null)
    expect(batch.count).toBe(1)
    expect(strokes.geometry.instanceCount).toBe(outline.geometry.instanceCount)
    expect(camera.layers.test(outline.layers)).toBe(true)
    expect(camera.layers.test(fill.layers)).toBe(true)

    const stroke = right.lite!.children.find(
      (node) => node.userData.line === 'line',
    )

    assert(stroke instanceof LineSegments2)

    const ink = stroke.material

    world.setSelected(right)
    world.render(clock, null)
    expect(batch.count).toBe(0)
    expect(right.full.visible).toBe(true)
    expect(stroke.material).not.toBe(ink)
    world.setSelected(null)
    left.pose!.opacity = 1
    world.render(clock, null)
    expect(batch.count).toBe(2)
    expect(stroke.material).toBe(ink)
    batch.addEventListener('dispose', released)
  } finally {
    world.dispose()
  }

  expect(released).toHaveBeenCalledOnce()
})

it('地形深度层只绘制一次，射线只检测附近地块的原始坡面', async () => {
  const { Ray, Raycaster, Vector3 } = await import('three')
  const size = 512
  const elevation: Elevation = (x, y) => 0.1 * x + 0.25 * y
  const cells: TerrainCell[] = []

  for (let y = 0; y < size; y += 8)
    for (let x = 0; x < size; x += 8)
      cells.push(terrainCell(x, y, x + 8, y + 8, elevation))

  const { world } = await makeWorld(
    [
      {
        kind: 'student',
        id: 'walker',
        pose: () => ({ x: 0, y: 0, h: 0, activity: 'waiting', speed: 0 }),
      },
    ],
    [],
    [],
    {
      elevation,
      terrainCells: () => cells,
      boundary: [
        [0, 0],
        [size, 0],
        [size, size],
        [0, size],
        [0, 0],
      ],
    },
  )

  try {
    const surfaces = world.items[0].group.parent!.children.filter(
      (node) => node.renderOrder === -3,
    )

    expect(surfaces).toHaveLength(1)

    const ray = new Raycaster(new Vector3(92, 250, 130), new Vector3(0, -1, 0))
    const triangles = vi.spyOn(Ray.prototype, 'intersectTriangle')
    const [hit] = ray.intersectObject(surfaces[0])

    expect(hit.object).toBe(surfaces[0])
    expect(hit.point.y).toBeCloseTo(elevation(92, 130) - 0.035, 4)
    expect(triangles.mock.calls.length).toBeLessThan(256)
    ray.far = 100
    expect(ray.intersectObject(surfaces[0])).toHaveLength(0)
  } finally {
    world.dispose()
  }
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
      world.render(clock, null)
      expect(bike.group.visible).toBe(true)

      const visible = zoom < 1 ? bike.lite : bike.full

      expect(visible!.visible).toBe(true)

      const lamps = visible!.children.find((m) => m.userData.fill === 'lamp')

      expect(lamps).toBeDefined()
      assert(lamps instanceof Mesh)
      lamps.geometry.computeBoundingBox()
      expect(lamps.geometry.boundingBox.min.x).toBeLessThan(-0.2)
      expect(lamps.geometry.boundingBox.max.x).toBeGreaterThan(0.4)
      colors.push(lamps.material.color)
    }

    const daylight = colors[0].getHex()

    clock.tick(8 * 15)
    world.render(clock, null)
    expect(colors[0].getHex()).not.toBe(daylight)
    expect(colors[1].getHex()).toBe(colors[0].getHex())
    bike.pose!.hidden = true
    world.render(clock, null)
    expect(bike.group.visible).toBe(false)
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

it.each(['car', 'van', 'shuttle'])(
  '%s 减速和刹停时点亮车尾，暂停保持灯态，起步后恢复示廓灯',
  async (kind) => {
    const pose = (t: number) => {
      const slowing = Math.min(0.5, Math.max(0, t - 0.2))
      const leaving = Math.max(0, t - 1)
      const speed = 1 - 2 * slowing + 2 * leaving

      return {
        x: Math.min(0.2, t) + slowing * (1 - slowing) + leaving ** 2,
        y: 0,
        h: 0,
        speed,
        activity: speed ? 'driving' : 'yielding',
        waiting: !speed,
      }
    }

    const { world, projection } = await makeWorld([{ kind, id: kind, pose }])
    const clock = campusDay()
    const [item] = world.items

    try {
      world.theme(
        new Proxy(
          {},
          { get: (o, k) => (k === '--live' ? '#ffffff' : '#222222') },
        ),
      )

      const rear = meshFixture(item.group.getObjectByName('rear-lights'))
      const high = meshFixture(item.group.getObjectByName('high-stop-light'))

      expect(rear).toBeDefined()
      expect(high).toBeDefined()
      assert(
        rear.material instanceof MeshBasicMaterial &&
          high.material instanceof MeshBasicMaterial,
      )
      projection.camera.left = projection.camera.bottom = -10
      projection.camera.right = projection.camera.top = 10
      for (const [t, braking, zoom] of [
        [0, false, 0.6],
        [0.4, true, 5],
        [0.4, true, 0.6],
        [0.9, true, 5],
        [1.2, false, 5],
      ] as const) {
        projection.camera.zoom = zoom
        projection.camera.updateProjectionMatrix()
        world.update(t, 10 + t / 15)
        world.render(clock, null)
        expect(high.visible).toBe(braking)
        expect(rear.material.color.getHexString()).toBe(
          braking ? 'ffffff' : '222222',
        )
        expect(item.group.visible).toBe(true)
      }

      const unlit = rear.material.color.getHex()

      world.render(clock, null, { ...clock.weather(), rain: 1, shade: 0.32 })
      expect(rear.material.color.getHex()).toBeGreaterThan(unlit)
      expect(high.visible).toBe(false)

      clock.tick(12 * 15)
      world.render(clock, null)
      expect(high.visible).toBe(false)
      expect(rear.material.color.getHex()).toBeGreaterThan(unlit)
      expect(rear.material.color.getHex()).toBeLessThan(
        high.material.color.getHex(),
      )
    } finally {
      world.dispose()
    }
  },
)

it('两辆配送车各自装卸时四角同步闪灯，暂停保持相位，驶离即关闭', async () => {
  const actors = [0, 1].map((i) => ({
    kind: 'van',
    id: 'van-' + i,
    pose(t: number) {
      const parked = i === 0 ? t < 1.2 : t > 1.2

      return {
        x: 0,
        y: i * 5,
        h: 0,
        speed: parked ? 0 : 2,
        activity: parked ? (i ? 'loading' : 'delivering') : 'driving',
      }
    },
  }))

  const { world } = await makeWorld(actors)

  try {
    const lights = world.items.map(({ group }) =>
      meshFixture(group.getObjectByName('hazard-lights')),
    )

    expect(lights.every(Boolean)).toBe(true)

    const points = lights[0].geometry.getAttribute('position')
    const corners = new Set()

    for (let i = 0; i < points.count; i++)
      corners.add(
        [Math.sign(points.getX(i)), Math.sign(points.getZ(i))].join(','),
      )

    expect(corners.size).toBe(4)
    for (const [t, expected] of [
      [0.1, [true, false]],
      [0.5, [false, false]],
      [0.5, [false, false]],
      [0.9, [true, false]],
      [1.7, [false, true]],
    ] as const) {
      world.update(t, 10 + t / 15)
      expect(lights.map((lamp) => lamp.visible)).toEqual(expected)
    }
  } finally {
    world.dispose()
  }
})

it.each(['shuttle', 'van'] as const)(
  '%s 离站接上下一段行程时保留整条道路的引导线',
  async (kind) => {
    const { throughService } =
      await import('@/components/cqupt-campus/sim/traffic/motor-traffic')

    const road = { length: 150, at: (x: number) => ({ x, y: 0, h: 0 }) }
    const trip = throughService(road, road, 5, 7)
    const [first, second] = trip.runs[0].stops
    const offset = first.arrival + 7 - 0.2

    const boundary: Coordinate[] = [
      [-10, -10],
      [170, -10],
      [170, 10],
      [-10, 10],
      [-10, -10],
    ]

    const { world, projection } = await makeWorld(
      [{ id: kind, kind, path: road, pose: (t: number) => trip(t + offset) }],
      [],
      [],
      { boundary },
    )

    const { frontOffset } =
      await import('@/components/cqupt-campus/models/actor-model')

    const clock = campusDay()
    const [vehicle] = world.items
    let original

    try {
      world.setSelected(vehicle)
      for (const t of [0, 0.35]) {
        world.update(t, 10 + t / 15)
        clock.elapsed = t

        const stop = world.prepare(clock, null)!
        const along = kind === 'shuttle' && t === 0 ? first.along : second.along

        const expected = projection.project(
          [along + frontOffset[kind], 0],
          0.24,
        )

        expect(stop[0]).toBeCloseTo(expected[0])
        expect(stop[1]).toBeCloseTo(expected[1])

        const trace = vehicle.group
          .parent!.children.flatMap((o) => o.children)
          .find(
            (o) =>
              o.visible &&
              o instanceof LineSegments2 &&
              !o.frustumCulled &&
              o.geometry.instanceCount > 32,
          )

        expect(trace).toBeDefined()
        assert(trace instanceof LineSegments2)
        original ??= trace.geometry
        expect(trace.geometry === original).toBe(true)
      }
    } finally {
      world.dispose()
    }
  },
)

it('小汽车倒车让行时亮倒车灯并收起引导线，挂回前进挡时同步恢复', async () => {
  const road = { length: 8, at: (x: number) => ({ x, y: 0, h: 0 }) }

  const pose = (t: number) => {
    const reversing = t > 0.2 && t < 0.8
    const held = reversing && t > 0.5

    const distance =
      2 +
      Math.min(t, 0.2) -
      Math.min(0.3, Math.max(0, t - 0.2)) +
      Math.max(0, t - 0.8)

    return {
      ...road.at(distance),
      distance,
      speed: held ? 0 : 1,
      activity: held ? 'reverseWait' : reversing ? 'givingWay' : 'driving',
    }
  }

  const { world } = await makeWorld([
    { id: 'car-1', kind: 'car', path: road, pose },
  ])

  const clock = campusDay()

  try {
    const [car] = world.items
    const light = car.group.getObjectByName('reverse-lights')!

    expect(light).toBeDefined()
    world.setSelected(car)
    for (const [t, backing] of [
      [0, false],
      [0.4, true],
      [0.7, true],
      [0.9, false],
    ] as const) {
      world.update(t, 10 + t / 15)
      clock.elapsed = t
      world.prepare(clock, null)

      const route = car.group.parent!.getObjectByName('selected-route')!

      expect(route.visible).toBe(!backing)
      expect(light.visible).toBe(backing)
    }
  } finally {
    world.dispose()
  }
})

it.each([
  [-5, false],
  [3, true],
])('生成林木时留出门前通道，入口中心横坐标 %i', async (x, treeRemains) => {
  // The two marked cover cells produce a trunk near (-5, 8.5) for the campus seed.
  const cover = [...Array(93).fill(''), ' '.repeat(49) + 'TT']
  const { visitor: student } = visitFixture()

  student.visit.approach = [
    [x, 3],
    [x, 9],
  ]

  const { world } = await makeWorld([student], [], cover)

  try {
    const scene = world.items[0].group.parent
    const canopy = scene!.getObjectByName('trees')

    expect(Boolean(canopy?.children.some((m) => m instanceof Mesh))).toBe(
      treeRemains,
    )
  } finally {
    world.dispose()
  }
})

it('校园总览用简化人物显示正在路上行走的学生', async () => {
  const pose = () => ({ x: 0, y: 0, h: 0, speed: 1.5, activity: 'walking' })

  const { world, projection } = await makeWorld([
    { kind: 'student', id: 'student-1', pose },
  ])

  try {
    projection.camera.zoom = 0.6
    projection.camera.updateProjectionMatrix()
    world.update(0, 10)
    world.render(campusDay(), null)
    expect(world.items[0].group.visible).toBe(true)
    expect(world.items[0].lite!.visible).toBe(true)
  } finally {
    world.dispose()
  }
})

it('骑行近远景的车轮和踏频随实际位移变化，停车后保持脚位', async () => {
  const pose = (t: number) => {
    const x = Math.min(0.8, t) + 2 * Math.max(0, Math.min(0.8, t - 1.3))

    return {
      x,
      y: 0,
      h: 0,
      speed: t < 0.8 ? 1 : t < 1.3 ? 0 : 2,
      activity: 'cycling',
    }
  }

  const { world, projection } = await makeWorld([
    { kind: 'cycle', id: 'bike', pose },
  ])

  const [bike] = world.items
  const clock = campusDay()

  try {
    projection.camera.left = projection.camera.bottom = -10
    projection.camera.right = projection.camera.top = 10

    for (const time of [0, 0.4, 0.9, 1.2, 1.6, 2]) {
      world.update(time, 10 + time / 15)

      const distance = bike.pose!.x / bike.group.scale.x

      for (const zoom of [5, 0.6]) {
        projection.camera.zoom = zoom
        projection.camera.updateProjectionMatrix()
        world.render(clock, null)

        const model = zoom > 1 ? bike.full : bike.lite
        const crank = model!.getObjectByName('crank')!

        expect(model!.visible).toBe(true)
        expect(crank.rotation.z).toBeCloseTo(-distance / (2 * 0.36), 5)

        for (const name of ['frontWheel', 'rearWheel']) {
          const wheel = model!.getObjectByName(name)!

          expect(wheel, name).toBeDefined()
          expect(wheel.rotation.z).toBeCloseTo(-distance / 0.36, 5)
        }
      }
    }
  } finally {
    world.dispose()
  }
})

it('会车绕行时身体朝向每一步的实际位移，步幅随绕行距离变化', async () => {
  const walkers = [1, -1].map((direction, i) => ({
    kind: 'student',
    id: 'walker-' + i,
    pose: (t: number) => ({
      x: direction * (t - 4),
      y: 0,
      h: i * Math.PI,
      speed: 1,
      activity: 'walking',
    }),
  }))

  const { world } = await makeWorld(walkers)
  const [walker] = world.items

  try {
    world.update(0, 10)

    let passing = false

    for (let i = 1; i <= 160; i++) {
      const { x, y } = requiredFixture(walker.pose)
      const phase = walker.phase

      world.update(i / 20, 10 + i / 300)

      const dx = walker.pose!.x - x
      const dy = walker.pose!.y - y

      if (Math.abs(dy) < 0.005) continue

      passing = true
      expect(-walker.group.rotation.y).toBeCloseTo(Math.atan2(dy, dx), 4)
      expect(walker.phase - phase).toBeCloseTo(Math.hypot(dx, dy) * 4.5, 4)
    }

    expect(passing).toBe(true)
  } finally {
    world.dispose()
  }
})

it('广场空地和矮台都能点选，走上广场的学生保留自己的选框', async () => {
  const corners: Coordinate[] = [
    [-9, -9],
    [9, -9],
    [9, 9],
    [-9, 9],
    [-9, -9],
  ]

  const square: CampusPlaza = {
    kind: 'plaza',
    name: '春华秋实广场',
    id: 'square',
    center: [0, 0],
    terraceCenter: [-6, -6],
    grove: [],
    lawns: [],
    rings: [corners],
    box: { minX: -9, maxX: 9, minY: -9, maxY: 9 },
  }

  const actor = {
    kind: 'student',
    id: 'student',
    pose: () => ({ x: 3, y: 1, h: 0, speed: 0 }),
  }

  const {
    world,
    projection: { camera },
  } = await makeWorld([actor], [], [], {
    plazas: [square],
    terrainCells: () => [terrainCell(-9, -9, 9, 9, () => 0)],
  })

  try {
    Object.assign(camera, {
      left: -20,
      right: 20,
      top: 20,
      bottom: -20,
      zoom: 2,
    })
    camera.position.set(0, 30, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    world.update(0, 10)
    world.items[0].group.parent!.updateMatrixWorld(true)
    world.render(campusDay(), null)
    for (const [x, z] of [
      [0, 5],
      [-4, -6],
    ] as const)
      expect(world.hit(50 + 5 * x, 50 + 5 * z, 100, 100)?.place).toBe(square)

    expect(world.hit(65, 55, 100, 100)?.place.id).toBe('student')

    const lights = world.places
      .find((v) => v.place === square)!
      .group.getObjectByName('square-light-pools')!

    expect(lights?.visible).toBe(false)

    const evening = campusDay()

    evening.tick(12 * 15)
    world.render(evening, null)
    expect(lights.visible).toBe(true)
    expect(world.hit(65, 55, 100, 100)?.place.id).toBe('student')
  } finally {
    world.dispose()
  }
})

it('总览保留建筑的实体和结构线，放大后恢复窗框的细线', async () => {
  const { place } = visitFixture()
  const { world, projection } = await makeWorld([], [place])
  const { shell } = requiredFixture(world.places.filter(isBuilding)[0])
  const outlines = shell.children.filter((n) => n.userData.line === 'line')
  const windows = shell.children.filter((n) => n.userData.line === 'detail')
  const walls = shell.children.filter((n) => n.userData.fill === 'body')
  const day = campusDay()

  try {
    expect(windows.length && outlines.length && walls.length).toBeGreaterThan(0)
    for (const zoom of [0.6, 3, 1]) {
      projection.camera.zoom = zoom
      world.render(day, null)
      expect([...outlines, ...walls].every((n) => n.visible)).toBe(true)
      expect(windows.every((n) => n.visible === zoom >= 1.5)).toBe(true)
    }
  } finally {
    world.dispose()
  }
})

it('点选带相对位置说明的无名楼保留外壳，仍可切换到有名称的教学楼', async () => {
  const { place: hall } = visitFixture()

  const { place: outline, student } = visitFixture({
    id: 'outline',
    name: '',
    description: ['九教北侧建筑 · 7', 'Building north of Teaching 9 · 7'],
    use: 'dormitory',
  })

  const { world } = await makeWorld([], [outline, hall])
  const [shell, classroom] = world.places.filter(isBuilding)

  try {
    world.setSelected(shell)
    expect(shell.section).toBeNull()
    expect(shell.shell.visible).toBe(true)
    expect(shell.residence).toBeNull()
    expect(student).toBeUndefined()
    world.setSelected(classroom)
    expect(classroom.section!.cut.visible).toBe(true)
    world.setSelected(shell)
    expect(classroom.shell.visible).toBe(true)
    expect(shell.section).toBeNull()
  } finally {
    world.dispose()
  }
})

it('校车近景和总览都保留空车窗，详情人数随实际上下客更新', async () => {
  const bus = {
    kind: 'shuttle',
    id: 'bus-windows',
    pose: () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'boarding' }),
  }

  const riders = [1, 2, 5].map((leave, i) => ({
    id: 'on-board-' + i,
    kind: 'rider',
    vehicleId: bus.id,
    pose: (t: number) =>
      t < leave
        ? {
            x: 0,
            y: 0,
            h: 0,
            hidden: true,
            speed: 0,
            activity: 'riding',
            carrier: bus.id,
            partySize: i === 0 ? 22 : 1,
          }
        : { x: i + 8, y: 6, h: 0, speed: 0, activity: 'waiting' },
  }))

  const { world, projection } = await makeWorld([bus, ...riders])
  const day = campusDay()

  try {
    for (const [time, count] of [
      [0, 24],
      [1.5, 2],
      [3, 1],
      [6, 0],
    ] as const) {
      world.update(time, 10 + time / 15)

      for (const zoom of [0.6, 3, 35]) {
        projection.camera.zoom = zoom
        projection.camera.updateProjectionMatrix()
        world.render(day, null)
        expect(
          Boolean(world.items[0].group.getObjectByName('occupied-seat')),
        ).toBe(false)
      }

      expect(world.items[0].riders).toBe(count)
    }
  } finally {
    world.dispose()
  }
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

it('候车时取出手机看一眼再收起，雨中腾出手撑伞，上车时收回物件', async () => {
  let activity = 'waiting'

  const { world } = await makeWorld([
    {
      id: 'passenger',
      kind: 'rider',
      pose: () => ({
        x: activity === 'waiting' ? 0 : 0.3,
        y: 0,
        h: 0,
        speed: 0,
        activity,
      }),
    },
  ])

  const [passenger] = world.items
  const day = campusDay()

  world.setSelected(passenger)

  function frame(t: number, rain = 0) {
    day.elapsed = t
    world.update(t, day.civilHours(), true, rain)
    world.prepare({ ...day, weather: () => ({ ...day.weather(), rain }) }, null)

    const visible: string[] = []

    passenger.full.traverseVisible((o) => visible.push(o.name))

    return visible
  }

  try {
    expect(frame(2)).toContain('phone')
    expect(passenger.pose!.detail).toBe('checkingShuttle')
    expect(frame(7)).not.toContain('phone')
    expect(passenger.pose!.detail).toBe('watchingForShuttle')
    expect(frame(2, 0.8)).toContain('umbrella')
    expect(passenger.pose!.detail).toBe('waitingInRain')
    expect(frame(2, 0.8)).not.toContain('phone')
    passenger.place.worldSeed = 'airport'

    const gestures = Array.from({ length: 8 }, (_, i) => {
      frame(12 + i * 10)

      return passenger.pose!.detail
    })

    expect(new Set(gestures).size).toBeGreaterThan(1)
    activity = 'boardingShuttle'
    expect(frame(11, 0.8)).not.toContain('phone')
    expect(frame(11, 0.8)).not.toContain('umbrella')
    expect(passenger.pose!.detail).toBeUndefined()
  } finally {
    world.dispose()
  }
})

it('图书馆单层剖面中读者在开放时出现，闭馆后离开', async () => {
  const { place } = visitFixture({ name: '老图书馆' })
  const { world } = await makeWorld([], [place])

  const { displayFloor } =
    await import('@/components/cqupt-campus/world/buildings/architecture')

  const day = campusDay()

  const b = requiredFixture(
    world.places.filter(isBuilding).find((o) => o.place === place),
  )

  try {
    world.setSelected(b)
    world.update(0, day.civilHours())
    displayFloor(b, 2)
    world.prepare(day, null)

    const readers = b.section!.visitors.filter((guest) => guest.floor === 2)

    expect(readers.some((guest) => guest.group.visible)).toBe(true)
    day.tick((22 - day.hour()) * 15)
    world.prepare(day, null)
    expect(readers.every((guest) => !guest.group.visible)).toBe(true)
    expect(
      readers.every((guest) => guest.group.parent === b.section!.floors[1]),
    ).toBe(true)
    expect(b.section!.shown).toBe(2)
  } finally {
    world.dispose()
  }
})

it('深色剖面内陈设的线条比背景清楚，并与轮廓高亮区分', async () => {
  const { place } = visitFixture({ name: '宜伦楼' })
  const { world } = await makeWorld([], [place])

  const b = requiredFixture(
    world.places.filter(isBuilding).find((o) => o.place === place),
  )

  const day = campusDay()

  try {
    world.theme(
      new Proxy<Record<string, string>>(
        { '--line': '#33373a', '--detail': '#202325', '--live': '#f4f5f5' },
        { get: (o, k) => o[String(k)] ?? '#141516' },
      ),
    )
    world.setSelected(b)
    world.update(0, 10)
    world.prepare(day, null)
    world.render(day, null, { ...day.weather(), shade: 0 })

    const table = b.section!.floors[0].getObjectByName('consultation-table')!
    const stroke = table.children.find((p) => p.userData.line === 'line')

    assert(stroke instanceof LineSegments2)

    const rgb = stroke.material.color.getHex() >> 16

    expect(rgb).toBeGreaterThan(100)
    expect(rgb).toBeLessThan(190)
  } finally {
    world.dispose()
  }
})

it('快进六小时与自然经过六小时在同一楼层得到相同的动作和位置', async () => {
  const { place } = visitFixture({ name: '数字图书馆' })
  const { world } = await makeWorld([], [place])

  const b = requiredFixture(
    world.places.filter(isBuilding).find((o) => o.place === place),
  )

  const natural = campusDay(),
    skipped = campusDay()

  natural.tick(90)
  skipped.skip(true)
  expect(natural.civilHours()).toBe(skipped.civilHours())

  function sample(day: SceneDay) {
    world.update(day.elapsed, day.civilHours(), true)
    world.prepare(day, null)

    return b
      .section!.visitors.filter((p) => p.floor === 1 && p.group.visible)
      .map((p) => p.group.position.toArray())
  }

  try {
    world.setSelected(b)
    expect(sample(skipped)).toEqual(sample(natural))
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

it('雨幕跟随山地镜头，使用 Yard 两层随雨量和倍率变化的雨丝，暂停时悬停', async () => {
  const pose = () => ({ x: 0, y: 0, h: 0, speed: 0, activity: 'arrived' })

  const { world, projection } = await makeWorld(
    [{ kind: 'student', id: 'student-1', pose }],
    [],
    [],
    { elevation: () => 56 },
  )

  const clock = campusDay()
  const camera = projection.camera

  Object.assign(camera, { left: -400, right: 400, zoom: 4 })

  const target = camera.position.clone().set(12, 56, -9)
  let root: Object3D = world.items[0].group

  while (root.parent) root = root.parent

  try {
    const rain = root.getObjectByName('rain')!

    expect(rain).toBeDefined()

    const weather = { ...clock.weather(), rain: 0.5 }

    world.render(clock, null, weather, target)
    expect(rain.visible).toBe(true)
    expect(
      rain.children.map((line) => {
        assert(line instanceof LineSegments2)

        return line.geometry.instanceCount
      }),
    ).toEqual([550, 550])
    expect(rain.position.toArray()).toEqual([12, 56, -9])
    expect(rain.scale.x).toBeCloseTo(320)

    const y = rain.children[0].position.y

    clock.tick(0.1)
    world.render(clock, null, weather, target)
    expect(rain.children[0].position.y).not.toBe(y)

    const paused = rain.children[0].position.y

    camera.zoom *= 2
    world.render(clock, null, weather, target)
    expect(rain.scale.x).toBeCloseTo(160)
    expect(rain.children[0].position.y).toBe(paused)
    world.render(clock, null, { ...weather, rain: 0 }, target)
    expect(rain.visible).toBe(false)
  } finally {
    world.dispose()
  }
})

it.each([
  ['checkingPhone', 'phone'],
  ['waterBreak', 'water-bottle'],
])('室外驻足时人物手中有与 %s 状态对应的物件', async (detail, prop) => {
  const pose = () => ({
    x: 0,
    y: 0,
    h: 0,
    speed: 0,
    activity: 'arrived',
    detail,
    gestureTime: 1.2,
  })

  const { world } = await makeWorld([
    { kind: 'student', id: 'student-1', pose },
  ])

  try {
    world.update(0, 10)

    const [student] = world.items

    world.setSelected(student)
    world.prepare(campusDay(), null)
    expect(student.full.getObjectByName(prop)?.visible).toBe(true)
  } finally {
    world.dispose()
  }
})

it('雨中停留的学生收起手机撑伞，人物卡片与手上动作一致', async () => {
  const { selectionStatus } =
    await import('@/components/cqupt-campus/sim/simulation')

  const pose = () => ({
    x: 0,
    y: 0,
    h: 0,
    speed: 0,
    activity: 'arrived',
    detail: 'checkingPhone',
  })

  const { world } = await makeWorld([
    { kind: 'student', id: 'student-1', pose },
  ])

  try {
    world.update(0, 10, false, 1)

    const [student] = world.items
    const clock = campusDay()

    const weather = clock.weather()

    clock.weather = () => ({ ...weather, rain: 1 })
    world.setSelected(student)
    world.prepare(clock, null)
    expect(
      selectionStatus(
        student.place,
        student.pose!.activity,
        'zh',
        student.pose,
      ),
    ).toBe('撑伞稍候')
    expect(student.full.getObjectByName('umbrella')!.visible).toBe(true)
    expect(student.full.getObjectByName('phone')).toBeUndefined()
    expect(
      selectionStatus(student.place, 'arrived', 'zh', { indoor: 'hall' }),
    ).toBe('楼内休息')
  } finally {
    world.dispose()
  }
})

it('平移镜头时复用楼体外壳的世界变换，屏外人物重新入镜时用最新位置', async () => {
  const { WebGLRenderer } = await import('three')
  const { place } = visitFixture()
  let x = 1000

  const actor = {
    id: 'walker',
    kind: 'student',
    pose: () => ({ x, y: 0, h: 0, speed: 1, activity: 'walking' }),
  }

  const { world, projection } = await makeWorld([actor], [place])
  const [building] = world.places.filter(isBuilding)
  const [walker] = world.items
  const day = campusDay()
  const { camera } = projection

  // Match WebGLRenderer's matrix-update contract before projecting the scene.
  vi.spyOn(WebGLRenderer.prototype, 'render').mockImplementation((scene) => {
    if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld()
  })

  try {
    camera.left = camera.bottom = -15
    camera.right = camera.top = 15
    camera.updateProjectionMatrix()
    world.update(0, 10)
    world.render(day, null)

    const shellMatrix = vi.spyOn(building.shell.children[0], 'updateMatrix')
    const walkerMatrix = vi.spyOn(walker.lite!.children[0], 'updateMatrix')

    world.render(day, null)
    expect(shellMatrix).not.toHaveBeenCalled()
    expect(walkerMatrix).not.toHaveBeenCalled()

    x = 2
    world.update(1, 10)
    world.render(day, null)
    expect(walkerMatrix).toHaveBeenCalled()
    expect(walker.group.matrixWorld.elements[12]).toBeCloseTo(x)
  } finally {
    world.dispose()
  }
})

it('绘制时跳过屏外整栋，平移到屋檐便恢复绘制和拾取，剖面仍可超出外壳', async () => {
  const { WebGLRenderer } = await import('three')
  const { place } = visitFixture()
  const { world, projection } = await makeWorld([], [place])
  const [building] = world.places.filter(isBuilding)
  const day = campusDay()
  const { camera } = projection
  let projected = new Set()

  vi.spyOn(WebGLRenderer.prototype, 'render').mockImplementation((scene) => {
    projected = new Set()
    scene.traverseVisible((o) => projected.add(o))
  })

  function pointAt(x: number, y: number) {
    camera.position.set(x, y, 100)
    camera.lookAt(x, y, 0)
    world.render(day, null)
  }

  try {
    camera.left = camera.bottom = -8
    camera.right = camera.top = 8
    camera.updateProjectionMatrix()
    pointAt(-200, 5)
    expect(projected.has(building.shell)).toBe(false)
    expect(building.group.visible).toBe(true)

    const wall = building.shell.children.find((node) => node.userData.fill)!
    const inspectWall = vi.spyOn(wall, 'raycast')

    expect(world.hit(50, 50, 100, 100)).toBeNull()
    expect(inspectWall).not.toHaveBeenCalled()

    pointAt(place.box.minX - 6, 5)
    expect(projected.has(building.shell)).toBe(true)
    expect(world.hit(95, 50, 100, 100)).toBe(building)

    world.setSelected(building)

    const floor = building.section!.floors[0]

    floor.position.y = 40
    pointAt(place.center[0], 41)
    expect(projected.has(floor)).toBe(true)
    expect(floor.matrixWorld.elements[13]).toBeCloseTo(40)

    world.setSelected(null)
    pointAt(place.center[0], 41)
    expect(projected.has(floor)).toBe(false)
    expect(projected.has(building.shell)).toBe(false)
  } finally {
    world.dispose()
  }
})

it('停在原处的校车仍更新到站信息，车身只在重新驶动时采样地面', async () => {
  const elevation = vi.fn((x) => 0.03 * x)

  const actor = {
    id: 'shuttle-geometry',
    kind: 'shuttle',
    pose: (t: number) => ({
      x: Math.max(0, t - 1),
      y: 0,
      h: 0,
      speed: t > 1 ? 1 : 0,
      activity: t > 1 ? 'driving' : 'boarding',
      atStop: t,
    }),
  }

  const { world } = await makeWorld([actor], [], [], { elevation })

  try {
    world.update(0, 10)

    const bus = world.items[0]
    const start = bus.group.position.clone()

    elevation.mockClear()
    world.update(0.25)
    world.update(0.5)
    expect(bus.pose!.atStop).toBeGreaterThan(0)
    expect(elevation).not.toHaveBeenCalled()
    expect(bus.group.position.equals(start)).toBe(true)

    world.update(1.5)
    expect(bus.group.position.x).toBeGreaterThan(0)
    expect(elevation).toHaveBeenCalled()
  } finally {
    world.dispose()
  }
})

it('全校总览合绘相邻楼的实墙与宽轮廓，仍能分别点选并切回原楼体', async () => {
  const { WebGLRenderer } = await import('three')
  const { place } = visitFixture()

  const neighbor: CampusBuilding = {
    ...place,
    id: 'neighbor',
    name: '第六教学楼',
    center: [place.center[0] + 35, place.center[1]],
    rings: place.rings.map((r) => r.map(([x, y]) => [x + 35, y])),
    box: { ...place.box, minX: place.box.minX + 35, maxX: place.box.maxX + 35 },
  }

  const { world, projection } = await makeWorld([], [place, neighbor])
  const { camera } = projection
  const day = campusDay()

  const originals = world.places
    .filter(isBuilding)
    .flatMap((b) => [
      b.shell.children.find((m) => m.userData.fill === 'body'),
      b.shell.children.find((m) => m.userData.line === 'line'),
    ])

  let submitted: Object3D[] = []

  vi.spyOn(WebGLRenderer.prototype, 'render').mockImplementation((scene) => {
    submitted = []
    scene.traverseVisible((node) => {
      if (node instanceof Mesh && node.layers.test(camera.layers))
        submitted.push(node)
    })
  })

  function frame(zoom: number) {
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    world.render(day, null)
  }

  try {
    camera.left = camera.bottom = -22
    camera.right = camera.top = 22
    camera.up.set(0, 0, -1)
    camera.position.set(73.5, 100, 2)
    camera.lookAt(73.5, 0, 2)
    frame(0.5)
    expect(originals.every((m) => !submitted.includes(m!))).toBe(true)
    for (const [px, building] of [
      [30, world.places[0]],
      [70, world.places[1]],
    ] as const)
      expect(world.hit(px, 50, 100, 100)).toBe(building)

    const farCount = submitted.length

    world.setSelected(world.places[0])
    frame(0.5)
    expect(world.places.filter(isBuilding)[0].section!.cut.visible).toBe(true)
    expect(submitted).toContain(originals[2])
    world.setSelected(null)
    frame(1)
    expect(originals.every((m) => submitted.includes(m!))).toBe(true)
    expect(submitted.length).toBeGreaterThan(farCount)
  } finally {
    world.dispose()
  }
})

it('总览按当前开灯状态合绘窗片，快进后保留两种窗色各自真实的三角形', async () => {
  const { WebGLRenderer } = await import('three')
  const { place } = visitFixture()

  const neighbor: CampusBuilding = {
    ...place,
    id: 'neighbor',
    name: '第六教学楼',
    center: [place.center[0] + 35, place.center[1]],
    rings: place.rings.map((ring) => ring.map(([x, y]) => [x + 35, y])),
    box: { ...place.box, minX: place.box.minX + 35, maxX: place.box.maxX + 35 },
  }

  const { world, projection } = await makeWorld([], [place, neighbor])
  const { camera } = projection
  const day = campusDay()

  const originals = world.places
    .filter(isBuilding)
    .flatMap(({ shell }) =>
      shell.children.filter(
        (m): m is Mesh =>
          m instanceof Mesh &&
          Array.isArray(m.material) &&
          m.userData.fill === 'window',
      ),
    )

  const primary = originals[0].material

  assert(Array.isArray(primary))

  const submissions: Mesh[] = []

  vi.spyOn(WebGLRenderer.prototype, 'render').mockImplementation((scene) => {
    submissions.length = 0
    scene.traverseVisible((m) => {
      if (
        m instanceof Mesh &&
        Array.isArray(m.material) &&
        m.material[0] === primary[0] &&
        m.layers.test(camera.layers)
      )
        submissions.push(m)
    })
  })

  const totals = (meshes: Mesh[]) => {
    const totals = [0, 0]

    for (const m of meshes)
      for (const g of m.geometry.groups) totals[g.materialIndex!] += g.count

    return totals
  }

  try {
    world.theme(new Proxy({}, { get: () => '#333333' }))
    camera.left = camera.bottom = -140
    camera.right = camera.top = 140
    camera.zoom = 0.2
    camera.updateProjectionMatrix()
    world.render(day, null)
    expect(submissions).toHaveLength(1)
    expect(totals(submissions)).toEqual(totals(originals))

    const morning = totals(submissions)

    day.skip(true)
    day.skip(true)
    world.render(day, null)
    expect(totals(submissions)).toEqual(totals(originals))
    expect(totals(submissions)).not.toEqual(morning)
  } finally {
    world.dispose()
  }
})

it('全校远景按校车各部件的实际世界坐标合绘，选中与放大还原原车', async () => {
  const { Matrix4 } = await import('three')

  const { world, projection } = await makeWorld(
    [-4, 6].map((x, i) => ({
      id: 'bus-' + i,
      kind: 'shuttle',
      lineNumber: 1,
      pose: () => ({ x, y: 0, h: 0.35, speed: 0, activity: 'boarding' }),
    })),
  )

  const day = campusDay()
  const { camera } = projection

  function body(item: MobileItem) {
    let face: Mesh | undefined

    item.full.traverse((m) => {
      if (!face && m instanceof Mesh && m.userData.fill === 'body') face = m
    })

    return requiredFixture(face)
  }

  const [a, b] = world.items

  const left = body(a),
    right = body(b)

  const batch = () =>
    a.group.parent!.children.find(
      (m): m is InstancedMesh =>
        m instanceof InstancedMesh && m.geometry === left.geometry,
    )

  try {
    world.update(0, 10)
    world.render(day, null)
    expect(batch()).toBeUndefined()
    camera.left = camera.bottom = -40
    camera.right = camera.top = 40
    camera.zoom = 0.2
    camera.updateProjectionMatrix()
    world.update(0, 10)
    world.render(day, null)
    expect(left.geometry).toBe(right.geometry)
    expect(batch()?.count).toBe(2)
    for (const [i, face] of [left, right].entries()) {
      const actual = new Matrix4()

      batch()!.getMatrixAt(i, actual)
      for (const [j, value] of face.matrixWorld.elements.entries())
        expect(actual.elements[j]).toBeCloseTo(value, 5)

      expect(camera.layers.test(face.layers)).toBe(false)
    }

    world.setSelected(a)
    world.render(day, null)
    expect(camera.layers.test(left.layers)).toBe(true)
    expect(batch()!.count).toBe(1)
    camera.zoom = 3
    camera.updateProjectionMatrix()
    world.render(day, null)
    expect(batch()!.visible).toBe(false)
    expect(camera.layers.test(right.layers)).toBe(true)
  } finally {
    world.dispose()
  }
})

it('总览拖动整身实例化的学生只更新绘制批次，点选时使用这一帧的坐标', async () => {
  let x = -4

  const { world, projection } = await makeWorld(
    [0, 1].map((n) => ({
      id: 'student-' + n,
      kind: 'student',
      matchSide: 1,
      pose: () => ({ x: n ? 6 : x, y: 0, h: 0, speed: 1, activity: 'walking' }),
    })),
  )

  const [student] = world.items
  const day = campusDay()
  const { camera } = projection

  try {
    camera.position.set(0, 50, 0)
    camera.up.set(0, 0, -1)
    camera.lookAt(0, 0, 0)
    camera.left = camera.bottom = -2
    camera.right = camera.top = 2
    camera.zoom = 0.2
    camera.updateProjectionMatrix()
    world.update(0, 10)
    world.render(day, null)

    const matrix = vi.spyOn(student.lite!.children[0], 'updateMatrix')

    x = 2
    world.update(1, 10)
    world.render(day, null)
    expect(matrix).not.toHaveBeenCalled()
    expect(student.group.visible).toBe(true)
    expect(world.hit(60, 50, 100, 100)).toBe(student)
    expect(student.lite!.children[0].matrixWorld.elements[12]).toBeCloseTo(2)
  } finally {
    world.dispose()
  }
})
