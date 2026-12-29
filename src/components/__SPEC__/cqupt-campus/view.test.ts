// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import type { createWorld as buildWorld } from '@/components/cqupt-campus/renderer/solid-world'
import type { SceneDay } from '@/components/cqupt-campus/renderer/scene-types'
import type { ViewOptions } from '@/components/cqupt-campus/renderer/view'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type {
  CampusModel,
  ShuttleLink,
} from '@/components/cqupt-campus/kernel/model-types'
import type { CampusPose } from '@/components/cqupt-campus/sim/traffic/actor-types'
import type { Station } from '@/components/cqupt-campus/page-types'
import type {
  DisplayChange,
  TagId,
} from '@/pages/post/components/factory-yard/types'
import { present } from '@/pages/post/components/factory-yard/presentation'

const { createWorld } = vi.hoisted(() => ({
  createWorld:
    vi.fn<
      (...args: Parameters<typeof buildWorld>) => ReturnType<typeof sceneWorld>
    >(),
}))

vi.mock('@/components/cqupt-campus/renderer/solid-world', () => ({
  createWorld,
}))

vi.mock('@/components/cqupt-campus/world/grounds', () => ({
  makeGrounds: (model: CampusModel) => ({
    baseRim: [],
    rim: model.boundary.length
      ? model.boundary
      : [
          [0, 0],
          [20, 20],
        ],
  }),
}))

vi.mock('@/components/cqupt-campus/renderer/plate', () => ({
  paperLayer: () => ({ draw() {} }),
}))

vi.mock('@/pages/post/components/factory-yard/presentation', () => ({
  palette: () => ({}),
  present: vi.fn(),
}))

afterEach(() => vi.unstubAllGlobals())

type HitTarget = {
  place: { kind: string; description?: string[] }
  anchor: number[]
  shell?: object
}

type SceneItem = HitTarget & {
  pose: Partial<Pick<CampusPose, 'hidden' | 'activity' | 'speed'>>
}

type PlaceActor = (elapsed: number) => number[] | void

type TagChange = Extract<DisplayChange, [TagId, unknown]>

function latestTag(name: TagId, visible = false) {
  const call = vi
    .mocked(present)
    .mock.calls.slice()
    .reverse()
    .find(
      (entry): entry is TagChange =>
        entry[0] === name && (!visible || Boolean(entry[1])),
    )

  return call?.[1]
}

function sceneWorld(items: SceneItem[], placeActor: PlaceActor) {
  return {
    items,
    places: [],
    theme() {},
    resize: vi.fn<ReturnType<typeof buildWorld>['resize']>(),
    dispose() {},
    update() {},
    advanceTraffic: vi.fn(),
    setSelected() {},
    showShuttleRoute: vi.fn(),
    hit: vi.fn<
      (x: number, y: number, width: number, height: number) => HitTarget | null
    >(() => items[0]),
    prepare(day: SceneDay) {
      for (const item of items) item.pose.hidden = day.hour() >= 22

      return placeActor(day.elapsed)
    },
    render() {},
  }
}

function lastWorld() {
  const result = createWorld.mock.results.at(-1)

  if (result?.type !== 'return')
    throw new Error('Expected the map to create its scene')

  return result.value
}

async function setupScene(
  guest: SceneItem | SceneItem[],
  placeActor: PlaceActor = () => {},
  rim?: Coordinate[],
  card?: HTMLElement,
  shuttleLinks: ShuttleLink[] = [],
  shuttleLines: Station[][] = [],
) {
  configure({ colors: {}, locale: 'zh', present() {} })

  const { mountCampus } =
    await import('@/components/cqupt-campus/renderer/view')

  let draw: FrameRequestCallback

  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    draw = fn

    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {})

  const motionPreference = { matches: true }

  vi.stubGlobal('matchMedia', () => motionPreference)
  class Observer {
    observe: (element: Element) => void = () => {}
    disconnect() {}
  }

  const resizeCallbacks = new WeakMap<
    Element,
    (entries: { target: Element }[]) => void
  >()

  vi.stubGlobal(
    'ResizeObserver',
    class extends Observer {
      constructor(callback: (entries: { target: Element }[]) => void) {
        super()
        this.observe = (element) => resizeCallbacks.set(element, callback)
      }
    },
  )
  vi.stubGlobal('IntersectionObserver', Observer)

  const canvas = document.createElement('canvas')

  canvas.setPointerCapture = canvas.releasePointerCapture = () => {}
  Object.defineProperties(canvas, {
    clientWidth: { value: 800 },
    clientHeight: { value: 500 },
  })
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 800, 500)
  if (card) document.createElement('div').append(canvas, card)

  const land = document.createElement('canvas')

  Object.defineProperty(land, 'getContext', {
    value: () => ({ setTransform() {}, clearRect() {} }),
  })

  const items = Array.isArray(guest) ? guest : [guest]

  createWorld.mockReturnValue(sceneWorld(items, placeActor))

  const onSelect = vi.fn<ViewOptions['onSelect']>(),
    onState = vi.fn<ViewOptions['onState']>(),
    onStopPositions = vi.fn<ViewOptions['onStopPositions']>()

  const view = mountCampus(
    canvas,
    land,
    {
      boundary: rim ?? [],
      elevation: (x) => x * 0.25,
      shuttleLinks,
      shuttleLines,
      samples: [],
      terrainCells: () => [],
      buildings: [],
      roads: [],
      fields: [],
      plazas: [],
      monuments: [],
      studentSample: 0,
      shuttleSections: [],
    },
    [],
    {
      language: () => 'zh',
      actors: [],
      onSelect,
      onState,
      onStopPositions,
    },
  )

  function pointer(type: string, x = 10, y = 10) {
    canvas.dispatchEvent(
      new PointerEvent(type, {
        button: 0,
        buttons: type === 'pointerdown' ? 1 : 0,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        clientX: x,
        clientY: y,
      }),
    )
  }

  return {
    view,
    canvas,
    land,
    motionPreference,
    frame: (time: number) => draw(time),
    notifyResize: (element: Element) =>
      resizeCallbacks.get(element)?.([{ target: element }]),
    pointer,
    onSelect,
    onState,
    onStopPositions,
  }
}

it('手机延后动画帧时，单指移动立即平移地面和建筑', async () => {
  const { canvas, frame, view } = await setupScene([])

  document.body.append(canvas)
  try {
    frame(performance.now() + 16)

    function touch(type: string, x: number) {
      canvas.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerType: 'touch',
          isPrimary: true,
          pointerId: 6,
          button: 0,
          buttons: 1,
          clientX: x,
          clientY: 100,
        }),
      )
    }

    touch('pointerdown', 200)
    touch('pointermove', 215)

    const initial = canvas.style.transform

    touch('pointermove', 240)
    expect(canvas.style.transform).not.toBe(initial)
    touch('pointerup', 240)
    frame(performance.now() + 32)
    expect(canvas.style.transform).toBe('')
  } finally {
    view.dispose()
    canvas.remove()
  }
})

it('暂停中的地图在绘图上下文恢复时重绘', async () => {
  const { view, frame, canvas } = await setupScene([])

  try {
    view.togglePause()
    frame(performance.now() + 100)

    const raf = vi.spyOn(window, 'requestAnimationFrame')

    canvas.dispatchEvent(new Event('webglcontextrestored'))
    expect(raf).toHaveBeenCalledOnce()
  } finally {
    view.dispose()
  }
})

it('减弱动态效果时直接跳到六小时后，地图和页头同步进入夜间', async () => {
  const item = { place: { kind: 'car' }, pose: {}, anchor: [0, 0] }
  const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
  const { view, frame, onState } = await setupScene(item)

  try {
    view.togglePause()
    view.skip()
    frame(1100)
    expect(onState.mock.lastCall![0]).toMatchObject({
      clock: '16:00',
      night: false,
    })
    view.skip()
    frame(1035)
    expect(onState.mock.lastCall![0]).toMatchObject({
      clock: '22:00',
      night: true,
    })
  } finally {
    view.dispose()
    now.mockRestore()
  }
})

it('全线站点按真实地形投影，定位任一站并缩放后仍对准地图', async () => {
  const guest = {
    place: { kind: 'car', id: 'car-1', mobile: true },
    pose: {},
    anchor: [15, 10],
  }

  const { view, frame, onStopPositions } = await setupScene(guest, undefined, [
    [-500, -700],
    [500, 700],
  ])

  const stations = [
    { name: '', english: '', id: 20, center: [-180, 340] },
    { name: '', english: '', id: 38, center: [-50, 50] },
  ]

  try {
    const t = performance.now()

    view.showStops(stations)
    frame(t + 100)

    const all = onStopPositions.mock.lastCall![0]

    expect(all.map((p) => p.id)).toEqual([20, 38])
    expect(
      all.every((p) => p.x > 12 && p.x < 788 && p.y > 12 && p.y < 488),
    ).toBe(true)

    view.showStops(stations, 38)
    frame(t + 200)
    expect(
      onStopPositions.mock.lastCall![0].find((p) => p.id === 38),
    ).toMatchObject({ x: 400, y: 250 })
    view.zoomBy(1.5)
    frame(t + 300)
    expect(
      onStopPositions.mock.lastCall![0].find((p) => p.id === 38),
    ).toMatchObject({ x: 400, y: 250 })
    view.showStops([])
    expect(onStopPositions.mock.lastCall![0]).toEqual([])
  } finally {
    view.dispose()
  }
})

it.each(['shuttle', 'van', 'car', 'cycle', 'student'])(
  '跟随刚起步的 %s 时，短帧和长帧都按 Yard 的时间响应平移',
  async (kind) => {
    const item = {
      place: { id: kind, kind, name: '移动对象', mobile: true },
      anchor: [10, 10],
      pose: { speed: 0 },
    }

    const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
    const { view, frame, pointer, motionPreference } = await setupScene(item)

    try {
      pointer('pointerdown')
      pointer('pointerup')
      view.toggleFollow()
      view.zoomBy(2)
      frame(1000)
      motionPreference.matches = false

      const projection = createWorld.mock.lastCall![4]
      const { camera, right } = projection
      let time = 1000
      let center = camera.position.dot(right)

      for (const [ms, distance] of [
        [16, 0.05],
        [33, 0.16],
        [8, 0.02],
        [20, 0],
      ]) {
        item.anchor[0] += distance
        center += (item.anchor[0] - center) * (1 - Math.exp((-6 * ms) / 1000))
        frame((time += ms))
        expect(camera.position.dot(right)).toBeCloseTo(center, 6)
      }
    } finally {
      view.dispose()
      now.mockRestore()
    }
  },
)

it('窄横屏在校界旁滚轮缩放后，校车仍在右侧卡片外居中', async () => {
  const bus = {
    place: { id: 'shuttle-1', kind: 'shuttle', mobile: true },
    anchor: [19, 10],
    pose: { speed: 4 },
  }

  const card = document.createElement('aside')

  card.id = 'card'
  card.getBoundingClientRect = () => new DOMRect(278, 133, 300, 311)

  const { view, frame, pointer, notifyResize } = await setupScene(
    bus,
    undefined,
    [
      [0, 0],
      [20, 0],
      [20, 20],
      [0, 20],
      [0, 0],
    ],
    card,
  )

  const [canvas] = createWorld.mock.lastCall!

  if (!(canvas instanceof HTMLCanvasElement))
    throw Error('Expected a DOM canvas')

  canvas.getBoundingClientRect = () => new DOMRect(37, 123, 551, 389)

  try {
    notifyResize(canvas)
    pointer('pointerdown')
    pointer('pointerup')
    view.toggleFollow()
    frame(performance.now() + 100)

    const tag = latestTag('tagSel')!

    expect(Math.abs(tag.y - 389 / 2)).toBeLessThanOrEqual(0.5)
    expect(Math.abs(tag.x - (278 - 37 - 8) / 2)).toBeLessThanOrEqual(0.5)

    canvas.dispatchEvent(
      new WheelEvent('wheel', { deltaY: -80, clientX: 200, clientY: 240 }),
    )
    frame(performance.now() + 200)

    const afterZoom = latestTag('tagSel')!

    expect(afterZoom.x).toBe(tag.x)
    expect(afterZoom.y).toBe(tag.y)
  } finally {
    view.dispose()
  }
})

it('暂停快进到闭馆的最后一帧也清除已离场访客的卡片、跟随和标签', async () => {
  const guest = {
    place: { id: 'visitor', name: '访客', kind: 'guest', mobile: true },
    anchor: [10, 10],
    pose: { activity: 'reading', speed: 0 },
  }

  const { view, frame, pointer, onSelect, onState } = await setupScene(guest)

  try {
    view.togglePause()
    pointer('pointerdown')
    pointer('pointerup')

    expect(onSelect).toHaveBeenLastCalledWith(guest.place)
    view.toggleFollow()

    let time = performance.now()

    for (let jump = 0; jump < 2; jump++) {
      view.skip()
      frame((time += 101))
    }

    expect(onState.mock.lastCall![0].clock).toBe('22:00')
    expect(onSelect).toHaveBeenLastCalledWith(null)
    expect(onState.mock.lastCall![0].following).toBe(false)
    expect(present).toHaveBeenCalledWith('tagSel', null)
  } finally {
    view.dispose()
  }
})

it('校门外悬停再点选车辆时镜头保持在原处，实际拖动才平移', async () => {
  const car = {
    place: { id: 'car-1', kind: 'car', name: '小汽车', mobile: true },
    anchor: [50, 70],
    pose: { activity: 'driving', speed: 0 },
  }

  const { view, frame, pointer } = await setupScene(car)
  let t = performance.now()
  const tick = () => frame((t += 100))

  const lastTag = (name: TagId) => latestTag(name, true)

  try {
    view.togglePause()
    view.locate('car-1')
    tick()
    view.clearSelection()
    pointer('pointermove')
    tick()

    const hover = lastTag('tagHover')!

    expect(hover).toBeDefined()
    pointer('pointerdown')
    pointer('pointerup')
    tick()
    expect(lastTag('tagSel')).toMatchObject({ x: hover.x, y: hover.y })
    pointer('pointerdown')
    pointer('pointermove', 30, 50)
    pointer('pointerup', 30, 50)
    tick()
    expect(lastTag('tagSel')).not.toMatchObject({ x: hover.x, y: hover.y })
  } finally {
    view.dispose()
  }
})

it('车辆尚在校外延长线上时清除选中和跟随，轮选跳过已出界的车辆', async () => {
  const item = {
    place: { id: 'van', name: '配送车', kind: 'van', mobile: true },
    anchor: [0, 0],
    pose: { h: 0, activity: 'driving', speed: 4 },
  }

  const { view, pointer, frame, onSelect, onState } = await setupScene(item)

  try {
    view.togglePause()
    pointer('pointerdown')
    pointer('pointerup')
    view.toggleFollow()
    expect(onState.mock.lastCall![0].following).toBe(true)
    Object.assign(item, { offPlate: true })
    frame(performance.now() + 100)
    expect(item.pose).toHaveProperty('hidden', false)
    expect(onSelect).toHaveBeenLastCalledWith(null)
    expect(onState.mock.lastCall![0].following).toBe(false)
    view.cycle(1)
    expect(onSelect).toHaveBeenLastCalledWith(null)
  } finally {
    view.dispose()
  }
})

it.each([
  [12, 300, 776, 188],
  [515, 10, 275, 300],
])(
  '查看内部时完整房间落在详情卡外可见的舞台上 (%i, %i)',
  async (x, y, w, h) => {
    const { Vector3 } = await import('three')

    const room = [
      [-25, -20],
      [25, -20],
      [25, 20],
      [-25, 20],
    ]

    const guest = {
      place: { name: '老图书馆', kind: 'building', rings: [room] },
      pose: {},
      anchor: [0, 0],
      base: 0,
      section: {
        shown: 0,
        storey: 4,
        floors: [{ position: { y: 0 } }],
        teachingRoom: room,
      },
    }

    const { view, frame, pointer } = await setupScene(guest, undefined, [
      [-200, -140],
      [200, 140],
    ])

    const [canvas, , , , { camera }] = createWorld.mock.lastCall!

    if (!(canvas instanceof HTMLCanvasElement))
      throw Error('Expected a DOM canvas')

    const stage = document.createElement('div'),
      card = document.createElement('aside')

    card.id = 'card'

    let cardRect = new DOMRect()

    card.getBoundingClientRect = () => cardRect
    stage.append(canvas, card)
    try {
      pointer('pointerdown')
      pointer('pointerup')
      view.inspect('classroom')
      // Vue lays out the new floor's rows and actions before the next paint.
      cardRect = new DOMRect(x, y, w, h)
      frame(performance.now() + 250)
      for (const [px, pz] of room)
        for (const z of [0, 4]) {
          const p = new Vector3(px, z, pz).project(camera)

          const sx = (1 + p.x) * 400,
            sy = (1 - p.y) * 250

          expect(sx).toBeGreaterThanOrEqual(0)
          expect(sy).toBeGreaterThanOrEqual(0)
          expect(sx).toBeLessThanOrEqual(w > 400 ? 800 : x)
          expect(sy).toBeLessThanOrEqual(w > 400 ? y : 500)
        }
    } finally {
      view.dispose()
    }
  },
)

it('全线图绘制选中线路的道路折线，定位站点沿用原线，关闭后清除', async () => {
  const actor = {
    place: { id: 'car-1', kind: 'car', mobile: true },
    pose: {},
    anchor: [0, 0],
  }

  const stops = [
    { name: '', english: '', id: 10, center: [0, 0] },
    { name: '', english: '', id: 12, center: [10, 10] },
  ]

  const points: Coordinate[] = [
    [0, 0],
    [0, 10],
    [10, 10],
  ]

  const { view } = await setupScene(actor, undefined, undefined, undefined, [
    { from: 10, to: 12, points },
  ])

  const world = lastWorld()

  try {
    view.showStops(stops)
    expect(world.showShuttleRoute).toHaveBeenLastCalledWith([points])

    const draws = world.showShuttleRoute.mock.calls.length

    view.showStops(stops, 12)
    expect(world.showShuttleRoute).toHaveBeenCalledTimes(draws)
    view.showStops([...stops].reverse())
    expect(world.showShuttleRoute).toHaveBeenLastCalledWith([
      [...points].reverse(),
    ])
    view.showStops([])
    expect(world.showShuttleRoute).toHaveBeenLastCalledWith([])
  } finally {
    view.dispose()
  }
})

it('键盘和地图中心点选命中同一对象，长按空格只切换一次暂停', async () => {
  const item = {
    place: { kind: 'car', name: '车辆' },
    pose: {},
    anchor: [10, 10],
  }

  const { canvas, view, frame, pointer, onSelect, onState } =
    await setupScene(item)

  document.body.append(canvas)

  const key = (key: string, repeat = false) =>
    canvas.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, repeat }),
    )

  try {
    frame(performance.now())
    key('Enter')
    expect(lastWorld().hit).toHaveBeenCalledWith(400, 250, 800, 500)
    expect(onSelect.mock.lastCall![0]).toBe(item.place)
    view.clearSelection()
    pointer('pointerdown', 400, 250)
    pointer('pointerup', 400, 250)
    expect(onSelect.mock.lastCall![0]).toBe(item.place)
    key(' ')

    const paused = onState.mock.lastCall![0].paused

    key(' ', true)
    expect(onState.mock.lastCall![0].paused).toBe(paused)
    view.zoomBy(1.4)
    frame(performance.now() + 30)
    expect(onState.mock.lastCall![0].zoomRatio).toBe(1.4)
  } finally {
    view.dispose()
    canvas.remove()
  }
})

it('点选楼内人物后可以跟随，并获取其所在楼层', async () => {
  const reader = {
    place: { id: 'reader', kind: 'guest', mobile: true, name: '读者' },
    building: { place: { id: 'hall' } },
    floor: 2,
    anchor: [0, 0],
    pose: { activity: 'reading', detail: 'turningPages' },
  }

  const { view, pointer, onState } = await setupScene(reader)

  try {
    pointer('pointerdown')
    pointer('pointerup')
    view.toggleFollow()
    expect(onState.mock.lastCall![0]).toMatchObject({
      following: true,
      visitorFloor: 2,
      buildingId: 'hall',
    })
  } finally {
    view.dispose()
  }
})
