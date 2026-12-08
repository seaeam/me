// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import type { createWorld as buildWorld } from '@/components/cqupt-campus/renderer/solid-world'
import type { SceneDay } from '@/components/cqupt-campus/renderer/scene-types'
import type { ViewOptions } from '@/components/cqupt-campus/renderer/view'
import type { Coordinate } from '@/components/cqupt-campus/kernel/geo-types'
import type {
  CampusModel,
  CampusRoad,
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

it('触屏缓存的建筑与地面使用原像素密度，复用画面时不重复准备场景', async () => {
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal('navigator', { maxTouchPoints: 5 })

  const { canvas, land, frame, view } = await setupScene([])
  const world = lastWorld()
  const prepare = vi.spyOn(world, 'prepare')
  const render = vi.spyOn(world, 'render')
  const time = performance.now()

  try {
    frame(time)

    const [width, height, ratio] = world.resize.mock.lastCall!

    expect(width).toBeGreaterThan(800)
    expect(height).toBeGreaterThan(500)
    expect(land.width).toBe(Math.round(width * ratio))
    expect(parseFloat(canvas.style.width)).toBe(width)

    const point = (type: string, x: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerType: 'touch',
          pointerId: 1,
          isPrimary: true,
          button: 0,
          buttons: 1,
          clientX: x,
          clientY: 150,
        }),
      )

    document.body.append(canvas)
    point('pointerdown', 200)
    point('pointermove', 210)
    point('pointermove', 216)
    frame(time + 16)
    expect(world.advanceTraffic).toHaveBeenCalledOnce()
    expect(prepare).toHaveBeenCalledTimes(1)
    expect(render).toHaveBeenCalledTimes(1)
    expect(canvas.style.transform).toContain('translate')
    expect(canvas.style.transform).not.toContain('scale')
    expect(land.style.transform).toBe(canvas.style.transform)
    point('pointerup', 216)
    frame(time + 32)
    expect(render).toHaveBeenCalledTimes(2)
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

it('悬停浮签只为可剖开的楼体提示查看内部，名称带有食堂的工作人员显示姓名', async () => {
  const staff = {
    place: { name: '食堂工作人员 1', kind: 'guest', mobile: true },
    anchor: [2, 8],
    pose: { activity: 'servingMeal' },
  }

  const building = {
    shell: {},
    place: { name: '中心食堂', kind: 'building' },
    anchor: [5, 8],
  }

  const { view, frame, pointer } = await setupScene(staff)
  const hit = lastWorld().hit

  const tag = () => latestTag('tagHover')?.text

  const now = performance.now()

  try {
    view.togglePause()
    hit.mockReturnValue(building)
    pointer('pointermove', 20, 10)
    frame(now + 20)
    expect(tag()).toBe('中心食堂 · 查看内部')
    hit.mockReturnValue(staff)
    pointer('pointermove', 28, 10)
    frame(now + 40)
    expect(tag()).toBe('食堂工作人员 1')
    hit.mockReturnValue({
      ...building,
      place: {
        kind: 'building',
        description: ['九教北侧建筑 · 7', 'Building 7'],
      },
    })
    pointer('pointermove', 34, 10)
    frame(now + 60)
    expect(tag()).toBe('九教北侧建筑 · 7')
  } finally {
    view.dispose()
  }
})

it('快速划过行人和车辆时，每帧只拾取鼠标最后指向的对象', async () => {
  const car = {
    place: { id: 'car', kind: 'car', name: '小汽车', mobile: true },
    anchor: [10, 8],
    pose: { speed: 2 },
  }

  const walker = {
    place: { id: 'student', kind: 'student', name: '学生', mobile: true },
    anchor: [2, 8],
    pose: { speed: 1 },
  }

  const { view, frame, pointer } = await setupScene(car)
  const hit = lastWorld().hit

  hit.mockImplementation((x) => (x < 20 ? walker : car))

  const tag = () => latestTag('tagHover')

  try {
    const now = performance.now()

    view.togglePause()
    pointer('pointermove', 6, 10)
    pointer('pointermove', 14, 10)
    pointer('pointermove', 28, 10)
    frame(now + 20)
    expect(hit.mock.calls).toEqual([[28, 10, 800, 500]])
    expect(tag()?.text).toBe('小汽车')
    pointer('pointermove', 6, 10)
    pointer('pointerleave')
    frame(now + 40)
    expect(hit).toHaveBeenCalledTimes(1)
    expect(tag()).toBeNull()
    pointer('pointermove', 6, 10)
    frame(now + 60)
    expect(tag()?.text).toBe('学生')
    pointer('pointerdown', 28, 10)
    pointer('pointerup', 28, 10)
    frame(now + 80)
    expect(latestTag('tagSel')?.text).toContain('小汽车')
  } finally {
    view.dispose()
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

it.each(['car', 'shuttle', 'van', 'cycle', 'student', 'ball'])(
  '跟随移动中的 %s 时，标签与同一帧的物体保持居中',
  async (kind) => {
    const item = {
      place: { id: kind, kind, name: '移动对象', mobile: true },
      anchor: [10, 8],
      focus: [10, 10],
      pose: { speed: 4 },
    }

    const { view, frame, pointer } = await setupScene(item, (t) => {
      item.focus = [10 + t * 4, 10]
      item.anchor = [item.focus[0], 8]
    })

    try {
      pointer('pointerdown')
      pointer('pointerup')
      view.toggleFollow()

      let t = performance.now()

      for (const dt of [100, 60, 20, 90]) {
        frame((t += dt))

        const label = latestTag('tagSel')

        expect(label!.x).toBe(400)
      }
    } finally {
      view.dispose()
    }
  },
)

it.each([
  'shuttle',
  'van',
  'car',
  'cycle',
  'student',
  'runner',
  'player',
  'rider',
  'ball',
])('跟随 %s 时，底部详情卡变高或变矮都能看见同一帧的移动目标', async (kind) => {
  const item = {
    place: { id: kind, kind, name: '移动对象', mobile: true },
    anchor: [10, 10],
    pose: { speed: 3 },
  }

  const card = document.createElement('aside')

  card.id = 'card'

  let top = 220

  card.getBoundingClientRect = () => new DOMRect(10, top, 780, 490 - top)

  const { view, frame, pointer, notifyResize } = await setupScene(
    item,
    (t) => {
      item.anchor = [10 + 3 * t, 10 + t]
    },
    undefined,
    card,
  )

  try {
    pointer('pointerdown')
    pointer('pointerup')
    view.toggleFollow()

    let time = performance.now()

    for (const cardTop of [220, 174, 304]) {
      top = cardTop
      notifyResize(card)
      frame((time += 100))

      const tag = latestTag('tagSel')!

      expect(tag.x).toBe(400)
      expect(tag.y).toBe((cardTop - 8) / 2)
    }
  } finally {
    view.dispose()
  }
})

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

it.each<
  [
    string,
    number | undefined,
    string | undefined,
    Pick<Station, 'name' | 'english'>?,
    number?,
  ]
>([
  ['student', undefined, undefined],
  ['car', undefined, undefined],
  ['cycle', undefined, undefined],
  ['shuttle', 1, '下一站 · 校车站 1'],
  [
    'shuttle',
    1,
    '下一站 · 腾飞门',
    { name: '腾飞门', english: 'Tengfei Gate' },
  ],
  ['van', 2, '下一站 · 装卸点 2'],
  ['shuttle', 2, '本站 · 腾飞门', undefined, 1],
  ['shuttle', undefined, '本站 · 腾飞门', undefined, 1],
  ['van', 2, '下一站 · 装卸点 2', undefined, 1],
  ['shuttle', undefined, undefined],
])(
  '%s 只为有站名的实际停靠点显示下一站标签',
  async (kind, number, text, station = undefined, atStopNumber = undefined) => {
    const item = {
      place: { id: kind, kind, name: '移动对象', mobile: true },
      destination: kind === 'student' ? { place: { name: '图书馆' } } : null,
      anchor: [4, 10],
      pose: {
        speed: atStopNumber ? 0 : 2,
        nextStopNumber: number,
        nextStation: station,
        atStopNumber,
        atStation: { name: '腾飞门', english: 'Tengfei Gate' },
      },
    }

    const { view, frame, pointer, onState } = await setupScene(item, () => [
      15, 10,
    ])

    try {
      pointer('pointerdown')
      pointer('pointerup')
      frame(performance.now() + 100)

      const tag = latestTag('tagStop')

      if (text) expect(tag?.text).toBe(text)
      else expect(tag).toBeNull()

      const state = onState.mock.lastCall![0]

      if (text) {
        expect(state.stopName).toBe(text.split(' · ')[1])
        expect(state.atStop).toBe(kind === 'shuttle' && Boolean(atStopNumber))
      } else expect(state.stopName).toBe('')
    } finally {
      view.dispose()
    }
  },
)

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

it.each([
  ['car', 'driving', 0, '向东'],
  ['shuttle', 'driving', Math.PI / 2, '向南'],
  ['van', 'driving', -Math.PI / 2, '向北'],
  ['cycle', 'cycling', Math.PI, '向西'],
] as const)(
  '%s 的选中标签与卡片共用 Yard 的方向和实时车速，让行时切回具体状态',
  async (kind, activity, h, heading) => {
    const item = {
      place: { id: kind, kind, name: '测试对象', mobile: true },
      anchor: [0, 0],
      pose: { h, activity: activity as string, speed: 3 },
    }

    const { view, frame, pointer, onState } = await setupScene(item)

    try {
      view.togglePause()
      pointer('pointerdown')
      pointer('pointerup')

      let t = performance.now()

      frame((t += 100))

      const status = heading + ' · 11 公里/小时'

      expect(onState.mock.lastCall![0].status).toBe(status)
      expect(present).toHaveBeenCalledWith(
        'tagSel',
        expect.objectContaining({ text: '测试对象 · ' + status }),
      )
      item.pose = { ...item.pose, activity: 'yielding', speed: 0 }
      frame((t += 100))
      expect(onState.mock.lastCall![0].direction).toBe(
        {
          向东: 'eastbound',
          向南: 'southbound',
          向北: 'northbound',
          向西: 'westbound',
        }[heading],
      )
      expect(onState.mock.lastCall![0].status).toBe('让行')
      expect(present).toHaveBeenCalledWith(
        'tagSel',
        expect.objectContaining({ text: '测试对象 · 让行' }),
      )
    } finally {
      view.dispose()
    }
  },
)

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

it('乘客步行离场且未登车时关闭详情和跟随', async () => {
  const rider = {
    place: { id: 'rider-1', kind: 'rider', mobile: true, name: '乘客 1' },
    pose: { activity: 'fromShuttle', speed: 1.3 },
    anchor: [10, 10],
  }

  const { view, frame, pointer, onSelect, onState } = await setupScene(rider)

  try {
    view.togglePause()
    pointer('pointerdown')
    pointer('pointerup')
    view.toggleFollow()

    let t = performance.now()

    for (let i = 0; i < 2; i++) {
      view.skip()
      frame((t += 101))
    }

    expect(onSelect).toHaveBeenLastCalledWith(null)
    expect(onState.mock.lastCall![0].following).toBe(false)
  } finally {
    view.dispose()
  }
})

it.each([
  ['classroom', 1, 2],
  ['classroom', 3, 10],
  ['studio', 2, 6],
  ['foodCounter', 1, 2],
  ['shop', 2, 7.2],
  ['supermarket', 1, 1.2],
  ['programme', 3, 10],
])(
  '选看 %s 时切换楼层并把相机对准设施高度',
  async (target, floor, centreHeight) => {
    const room = [
      [6, 12],
      [18, 12],
      [18, 20],
      [6, 20],
    ]

    const guest = {
      place: {
        teachingLevel: target === 'classroom' ? floor : 1,
        id: 'school',
        name: '教学楼',
        kind: 'building',
        rings: [
          [
            [-30, -30],
            [30, -30],
            [30, 30],
            [-30, 30],
          ],
        ],
      },
      pose: {},
      anchor: [0, 0],
      base: 0,
      section: {
        shown: 0,
        storey: 4,
        floors: [0, 4, 8, 12].map((y) => ({ position: { y }, visible: true })),
        teachingRoom: room,
        shop: { level: 2.5, corners: room },
        foodCounter: { level: 1, corners: room },
        drawingStudio: { level: 2, corners: room },
        programmeRooms: { 3: { level: 3, corners: room } },
      },
    }

    const wholeFloor = target === 'supermarket'

    if (wholeFloor) {
      guest.place.name = '莘莘美食城'
      guest.section.shop.level = 1
    }

    const { view, frame, pointer, onState } = await setupScene(guest)

    pointer('pointerdown')
    pointer('pointerup')
    if (target === 'programme') view.showFloor(floor)

    view.inspect(wholeFloor ? 'shop' : target)
    expect(onState.mock.lastCall![0].floorMode).toBe(floor)
    expect(guest.section.floors[floor].visible).toBe(false)
    frame(performance.now() + 200)

    const { camera } = createWorld.mock.lastCall![4]
    const { Vector3 } = await import('three')

    const centre = new Vector3(
      wholeFloor ? 0 : 12,
      centreHeight,
      wholeFloor ? 0 : 16,
    ).project(camera)

    expect(centre.x).toBeCloseTo(0)
    expect(centre.y).toBeCloseTo(0)
    view.dispose()
  },
)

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

it('从同一公开站位切换行车方向时，站牌引线指向乘客候车的那一侧', async () => {
  const bus = {
    place: {
      kind: 'shuttle',
      id: 'shuttle-1',
      lineNumber: 2,
      boardingStops: [new Map([[6, [10, 4]]]), new Map([[6, [10, -7]]])],
    },
    pose: {},
    anchor: [0, 0],
  }

  const { view, frame, onStopPositions } = await setupScene(bus, undefined, [
    [-80, -80],
    [80, 80],
  ])

  const fixed = { name: '', english: '', id: 34, center: [0, 0] }
  const station = { name: '', english: '', id: 6, center: [12, 0] }
  const stops = [fixed, station]
  const t = performance.now()

  function pin(stations: Station[], lineNumber?: number, inbound?: boolean) {
    view.showStops(stations, fixed.id, lineNumber, inbound)
    frame(t + 100)

    const { x, y } = onStopPositions.mock.lastCall![0].find(
      (p) => p.id === station.id,
    )!

    return [x, y]
  }

  try {
    const outbound = pin([fixed, { ...station, center: [10, 4] }])
    const returning = pin([fixed, { ...station, center: [10, -7] }])

    expect(outbound).not.toEqual(returning)
    expect(pin(stops, 2, false)).toEqual(outbound)
    expect(pin([...stops].reverse(), 2, true)).toEqual(returning)
  } finally {
    view.dispose()
  }
})

it.each([
  ['student', '数字图书馆'],
  ['runner', '太极运动场'],
  ['player', '桂花篮球场'],
])(
  '%s 走向有名字的地点时，在路线终点显示目的地，结束行程后收起',
  async (kind, destination) => {
    const item = {
      place: { id: kind, kind, name: '学生', mobile: true },
      anchor: [4, 10],
      pose: { speed: 1.5, destination: destination as string | null },
    }

    const { view, frame, pointer } = await setupScene(item, () => [15, 10])

    try {
      pointer('pointerdown')
      pointer('pointerup')
      frame(performance.now() + 100)

      const tag = () => latestTag('tagStop')

      expect(tag()?.text).toBe('目的地 · ' + destination)
      item.pose.destination = null
      frame(performance.now() + 200)
      expect(tag()).toBeNull()
    } finally {
      view.dispose()
    }
  },
)

it('同线两个区段在同名车站分开候车，切换区段时保留整条线并定位到所选车辆的路边', async () => {
  const vehicle = (id: string, y: number) => ({
    place: {
      id,
      kind: 'shuttle',
      lineNumber: 2,
      boardingStops: [new Map([[34, [10, y]]]), new Map()],
    },
    pose: {},
    anchor: [0, 0],
  })

  const { view, frame, onStopPositions } = await setupScene(
    [vehicle('first', 3), vehicle('second', -6)],
    undefined,
    [
      [-80, -80],
      [80, 80],
    ],
  )

  const stops = [
    { name: '', english: '', id: 6, center: [0, 0] },
    { name: '', english: '', id: 34, center: [10, 0] },
  ]

  const time = performance.now()

  const pin = (list: Station[], id: string) => {
    view.showStops(list, 6, 2, false, id)
    frame(time + 100)

    const { x, y } = onStopPositions.mock.lastCall![0].find((p) => p.id === 34)!

    return [x, y]
  }

  try {
    const a = pin(stops, 'first')
    const b = pin(stops, 'second')

    expect(b).not.toEqual(a)
    expect(pin(stops, 'first')).toEqual(a)
  } finally {
    view.dispose()
  }
})

it.each(['car', 'shuttle', 'van', 'cycle'])(
  '%s 详情按当前车道显示道路名称，转入无名道路后给出最近站点及直线距离',
  async (kind) => {
    const { campusDrives } =
      await import('@/components/cqupt-campus/sim/traffic/road-network')

    const points: Coordinate[] = [
      [0, 0],
      [20, 0],
      [40, 0],
      [60, 0],
    ]

    const roads: CampusRoad[] = [
      {
        kind: 'road',
        id: 'approach',
        use: 'service',
        points: points.slice(0, 2),
      },
      {
        kind: 'road',
        id: 'youyi',
        use: 'residential',
        points: points.slice(1, 3),
        name: '友谊路',
      },
      { kind: 'road', id: 'exit', use: 'service', points: points.slice(2) },
      {
        kind: 'road',
        id: 'side-street',
        use: 'residential',
        points: [
          [50, -20],
          [50, 20],
        ],
        name: '旁路',
      },
    ]

    const network = campusDrives(roads, [])

    const road = network.lane(
      kind === 'car' || kind === 'van' ? points : [...points].reverse(),
    )

    const stops = [
      [
        {
          id: 1,
          name: '崇文门',
          english: 'Chongwen Gate',
          center: [50, 11.45],
        },
      ],
    ]

    const pose = (d: number) => ({
      ...road.at(d),
      distance: d,
      roadAlong: d,
      ...(kind === 'car' ? {} : { road }),
      activity: 'driving',
      speed: 3,
    })

    const item = {
      place: {
        id: kind,
        kind,
        name: '测试车辆',
        mobile: true,
        path: kind === 'car' ? road : network.lane(points),
      },
      anchor: [0, 0],
      pose: pose(30),
    }

    const { view, frame, pointer, onState } = await setupScene(
      item,
      undefined,
      undefined,
      undefined,
      [],
      stops,
    )

    try {
      pointer('pointerdown')
      pointer('pointerup')

      let t = performance.now()

      frame((t += 100))
      expect(onState.mock.lastCall![0].street).toBe('友谊路')
      expect(onState.mock.lastCall![0].nearestStop).toBeFalsy()

      const outbound = kind === 'car' || kind === 'van'

      item.pose = pose(outbound ? 50 : 10)
      frame((t += 100))
      expect(onState.mock.lastCall![0].street).toBeFalsy()
      expect(onState.mock.lastCall![0].nearestStop).toMatchObject({
        name: '崇文门',
        metres: outbound ? 10 : 15,
      })
    } finally {
      view.dispose()
    }
  },
)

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

it('校车详情显示车次当前的实载人数', async () => {
  const bus = {
    place: { kind: 'shuttle', id: 'shuttle-1', mobile: true },
    anchor: [10, 10],
    pose: { activity: 'driving' },
    riders: 16,
  }

  const { view, pointer, onState } = await setupScene(bus)

  try {
    pointer('pointerdown')
    pointer('pointerup')
    expect(onState.mock.lastCall![0].riders).toBe(16)
  } finally {
    view.dispose()
  }
})

it('通过场地入口查看运动员时可看清手脚，镜头容纳邻近队友', async () => {
  const athlete = {
    place: {
      id: 'forward',
      kind: 'footballer',
      mobile: true,
      venueId: 'taiji',
    },
    anchor: [0, 0],
    pose: { x: 0, y: 0, h: 0, speed: 1 },
  }

  const { view, frame } = await setupScene(athlete)

  try {
    frame(100)
    view.locate('forward')
    frame(116)

    const { camera } = createWorld.mock.lastCall![4]
    const width = (camera.right - camera.left) / camera.zoom

    expect(width).toBeGreaterThanOrEqual(19)
    expect(width).toBeLessThanOrEqual(35)
  } finally {
    view.dispose()
  }
})

it('信息卡排版在相同尺寸通知视口时保留已绘制的画布', async () => {
  const item = { place: { kind: 'car' }, pose: {}, anchor: [0, 0] }
  const { view, canvas, notifyResize } = await setupScene(item)
  const world = lastWorld()
  const initial = world.resize.mock.calls.length

  try {
    notifyResize(canvas)
    expect(world.resize).toHaveBeenCalledTimes(initial)
    canvas.getBoundingClientRect = () => new DOMRect(0, 0, 428, 800)
    notifyResize(canvas)
    expect(world.resize).toHaveBeenCalledTimes(initial + 1)
  } finally {
    view.dispose()
  }
})
