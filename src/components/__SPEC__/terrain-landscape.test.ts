// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import TerrainLandscape from '../terrain-landscape/index.vue'
import { buildTerrain, isWater, type Scene } from '../terrain-landscape/scene'
import { terrainMotion } from '../terrain-landscape/motion'
import * as motion from '../terrain-landscape/motion'
import { factoryPainter } from '../terrain-landscape/factory'
import { factoryRenderer } from '../terrain-landscape/factory-renderer'
import { prepareYardRange } from '../terrain-landscape/factory-range'
import { harbourSkyline } from '../terrain-landscape/harbour'
import { sampleRidge } from '../terrain-landscape/engraved'
import { groundHeight, riverCenter } from '../terrain-landscape/height'
import { terrainPainter } from '../terrain-landscape/paint'
import { waterCamera, waterSurface } from '../terrain-landscape/water'

function mountLandscape(scene?: Scene, phone = false) {
  let intersect!: (visible: boolean) => void
  let width = 360
  let resize!: () => void
  const motion = Object.assign(new EventTarget(), { matches: false })
  let tick!: FrameRequestCallback

  const frame = vi.fn((callback: FrameRequestCallback) => {
    tick = callback

    return 17
  })

  const clear = vi.fn()
  const reset = vi.fn()
  const noop = () => {}

  const context = new Proxy(
    { clearRect: clear, setTransform: reset },
    {
      get(target, property) {
        return Reflect.get(target, property) ?? noop
      },
    },
  )

  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  vi.spyOn(
    HTMLCanvasElement.prototype,
    'clientWidth',
    'get',
  ).mockImplementation(() => width)
  vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(
    180,
  )
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(notify: (entries: { isIntersecting: boolean }[]) => void) {
        intersect = (visible) => notify([{ isIntersecting: visible }])
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(notify: () => void) {
        resize = notify
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', (query: string) =>
    query.includes('pointer: coarse') ? { matches: phone } : motion,
  )
  vi.stubGlobal('requestAnimationFrame', frame)

  const cancel = vi.fn()

  vi.stubGlobal('cancelAnimationFrame', cancel)

  const wrapper = mount(TerrainLandscape, {
    props: { scene: scene ?? 'summit', footer: !scene },
  })

  return {
    wrapper,
    motion,
    frame,
    clear,
    reset,
    cancel,
    intersect,
    tick: (now: number) => tick(now),
    resize: (nextWidth: number) => {
      width = nextWidth
      resize()
    },
  }
}

it('地形离屏时暂停，返回视口复用画布，减少动效时只绘制静帧', () => {
  const { wrapper, motion, frame, clear, reset, cancel, intersect, resize } =
    mountLandscape()

  expect(frame).not.toHaveBeenCalled()
  intersect(true)
  expect(frame).toHaveBeenCalledTimes(1)
  intersect(false)
  expect(cancel).toHaveBeenCalledWith(17)
  intersect(true)
  expect(reset).toHaveBeenCalledTimes(1)

  motion.matches = true
  motion.dispatchEvent(new Event('change'))
  expect(clear).toHaveBeenCalledTimes(1)
  expect(frame).toHaveBeenCalledTimes(2)
  resize(390)
  expect(reset).toHaveBeenCalledTimes(2)
  expect(clear).toHaveBeenCalledTimes(2)
  wrapper.unmount()
  motion.dispatchEvent(new Event('change'))
  expect(clear).toHaveBeenCalledTimes(2)
})

it('手机河谷停稳后停止重绘，手指滑过后继续产生视差并允许页面滚动', () => {
  const { wrapper, clear, intersect, tick } = mountLandscape('canyon')

  intersect(true)
  for (const now of [0, 2050, 6000, 12000, 18000]) tick(now)

  clear.mockClear()
  tick(18100)
  expect(clear).not.toHaveBeenCalled()

  const touch = new PointerEvent('pointermove', {
    pointerType: 'touch',
    clientX: 16,
    clientY: 32,
    cancelable: true,
  })

  window.dispatchEvent(touch)
  tick(18300)
  expect(touch.defaultPrevented).toBe(false)
  expect(clear).toHaveBeenCalledTimes(1)
  wrapper.unmount()
})

it('手机长标题的高画幅给文字留出上方天空', () => {
  const { rows } = buildTerrain('tidal', 375, 380)
  const skyline = Math.min(...rows.map((row) => Math.min(...row.points)))

  expect(skyline).toBeGreaterThan(380 * 0.3)
})

it('前排山体和树只擦去被遮挡的线，不给地形铺底色', () => {
  const fills = new Set<GlobalCompositeOperation>()

  const state = {
    globalCompositeOperation: 'source-over' as GlobalCompositeOperation,
    fill() {
      fills.add(this.globalCompositeOperation)
    },
  }

  const ctx = new Proxy(state, {
    get(target, property) {
      return Reflect.get(target, property) ?? (() => {})
    },
  })

  terrainPainter(
    ctx as unknown as CanvasRenderingContext2D,
    buildTerrain('canyon', 375, 180),
  )(1, 0, 0, 1)
  expect([...fills]).toEqual(['destination-out'])
})

it('山景分块显现用时 2050 毫秒，再次入场重新展开', () => {
  const motion = terrainMotion()

  expect(motion.advance(0).reveal).toBe(0)
  expect(motion.advance(1025).reveal).toBeCloseTo(0.835, 2)
  expect(motion.advance(1025).reveal).toBe(1)
  motion.enter()
  expect(motion.advance(0).reveal).toBe(0)
})

it('潮汐和港湾在 2.1 秒内从低机位加速、抬升，再减速停稳', () => {
  for (const scene of ['tidal', 'harbour'] as const) {
    const motion = terrainMotion()
    const frame = (delta: number) => motion.advance(delta, scene)

    expect(frame(0)).toMatchObject({ arrival: 0, reveal: 1 })
    expect(frame(260).arrival).toBeLessThan(0.04)
    expect(frame(790).arrival).toBeCloseTo(0.5, 1)
    expect(frame(630).arrival).toBeGreaterThan(0.93)
    expect(frame(420).arrival).toBe(1)
    expect(frame(5000).arrival).toBe(1)
  }
})

it('双峰的鼠标视差只改变横向视角', () => {
  const motion = terrainMotion()

  motion.point(1, 1)

  const frame = motion.advance(2400, 'basin')

  expect(frame.reveal).toBe(1)
  expect(frame.panX).toBeLessThan(-0.9)
  expect(frame.panY).toBe(0)
})

it('协同编辑的双峰初次进入和滚回视口时逐步揭开', () => {
  const camera = terrainMotion()
  const visible = (ms: number) => camera.advance(ms, 'basin').reveal

  expect(visible(0)).toBe(0)
  expect(visible(300)).toBeGreaterThan(0)
  expect(visible(400)).toBeLessThan(0.9)
  expect(visible(1400)).toBe(1)
  camera.enter()
  expect(visible(16)).toBeLessThan(0.05)
})

it('镜头向右时各深度沿新的视线重新采样，相邻折点的高度变化不同', () => {
  const { rows, step, left, width, eye, focal, horizon } = buildTerrain(
    'summit',
    1280,
    480,
    2,
    true,
  )

  const cameraX = -0.22
  const shift = (z: number) => (-cameraX * focal) / z
  const samples = [rows[18], rows[65]]

  expect(shift(samples[1].distance)).toBeGreaterThan(shift(samples[0].distance))

  for (const row of samples) {
    const scale = focal / row.distance
    const column = Math.floor(row.points.length * 0.6)
    const worldX = (left + column * step - width / 2) / scale + cameraX
    const moved = sampleRidge(row, column, -shift(row.distance) / step)

    const expectedY =
      horizon + (eye - groundHeight('summit', worldX, row.distance)) * scale

    expect(Math.abs(moved - expectedY)).toBeLessThan(0.22)
    expect(moved).not.toBe(row.points[column])
    expect(moved - row.points[column]).not.toBeCloseTo(
      sampleRidge(row, column + 1, -shift(row.distance) / step) -
        row.points[column + 1],
      4,
    )
  }
})

it('站点页脚的最近一排坡面延伸到画布底边', () => {
  const { rows } = buildTerrain('summit', 1280, 342, 2, true)

  expect(Math.min(...rows[rows.length - 1].points)).toBeGreaterThan(342)
})

it('已到岸边的水景滚回视口时延续原来的机位', () => {
  const camera = terrainMotion()

  camera.advance(2400, 'harbour')
  camera.enter()
  expect(camera.advance(0, 'harbour').arrival).toBe(1)
})

it('官网山景的左右峰和前坡具有稳定的海拔参照', () => {
  expect(groundHeight('summit', -1.95, 4.7)).toBeCloseTo(0.70521, 4)
  expect(groundHeight('summit', 1.15, 4.3)).toBeCloseTo(0.82192, 4)
  expect(groundHeight('summit', 0.2, 2.4)).toBeCloseTo(0.03464, 4)
})

it('推进经过实测中段机位时仍在加速，末段接近静止', () => {
  const camera = terrainMotion()

  expect(camera.advance(2100 * 0.47, 'tidal').arrival).toBeCloseTo(0.465, 3)
  expect(camera.advance(2100 * 0.23, 'tidal').arrival).toBeCloseTo(0.884, 3)
})

it('刻线揭开时，前缘的小格有两个中间透明度', () => {
  const erasure = new Set<number>()

  const state = {
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillRect() {
      if (this.globalCompositeOperation === 'destination-out')
        erasure.add(Math.round(this.globalAlpha * 3))
    },
  }

  const ctx = new Proxy(state, {
    get(target, key) {
      return Reflect.get(target, key) ?? (() => {})
    },
  })

  terrainPainter(
    ctx as unknown as CanvasRenderingContext2D,
    buildTerrain('summit', 600, 200),
  )(0, 0, 0, 0.45)
  expect(erasure.has(1) && erasure.has(2)).toBe(true)
})

it('河谷前景每四排剖面只在河床中央留一条水纹', () => {
  const terrain = buildTerrain('canyon', 1280, 313)
  const crossed = new Set<number>()

  let stroke = 0,
    previous = 0

  const ctx = new Proxy(
    {
      moveTo(x: number) {
        previous = x
      },
      lineTo(x: number) {
        const row = terrain.rows[terrain.rows.length - 1 - stroke]

        if (row && row.distance > 2 && row.distance < 3) {
          const center =
            terrain.width / 2 +
            (riverCenter(row.distance) * terrain.focal) / row.distance

          if (previous <= center && x >= center) crossed.add(stroke)
        }

        previous = x
      },
      stroke() {
        stroke++
      },
    },
    {
      get(target, key) {
        return Reflect.get(target, key) ?? (() => {})
      },
    },
  )

  terrainPainter(ctx as unknown as CanvasRenderingContext2D, terrain)(
    0,
    0,
    0,
    1,
  )
  expect(crossed.size).toBeGreaterThan(0)
  expect([...crossed].every((i) => i % 4 === 0)).toBe(true)
})

it('宽屏河谷的左右岸延伸到页头底边', () => {
  const t = buildTerrain('canyon', 1280, 313)
  const front = t.rows[t.rows.length - 1]

  for (const x of [0, t.width - 1]) {
    const i = Math.round((x - t.left) / t.step)

    expect(front.points[i]).toBeGreaterThanOrEqual(t.height)
  }
})

it.each([
  [320, 269],
  [390, 328],
  [430, 361],
  [600, 430],
])(
  '手机河谷在 %i 像素宽时按教程页的机位取景，标题换行只移动天际线',
  (width, band) => {
    for (const height of [186, 284]) {
      const t = buildTerrain('canyon', width, height)
      const row = t.rows[Math.floor(t.rows.length / 2)]
      const column = 20
      const scale = t.focal / row.distance
      const x = (t.left + column * t.step - width / 2) / scale

      expect(t.focal).toBeCloseTo(
        band / (2 * Math.tan((25 * Math.PI) / 180)),
        2,
      )
      expect(height - t.horizon).toBeCloseTo(band * 0.425, 2)
      expect(row.points[column]).toBeCloseTo(
        t.horizon + (t.eye - groundHeight('canyon', x, row.distance)) * scale,
        3,
      )
    }
  },
)

it('手机河谷按当前镜头布置树丛，只为两侧各预留 4% 的视差余量', () => {
  const { trees, width, focal } = buildTerrain('canyon', 390, 280)

  const positions = trees.map(
    (tree) => 0.5 + ((tree.x / tree.z) * focal) / width,
  )

  expect(Math.min(...positions)).toBeGreaterThanOrEqual(-0.04)
  expect(Math.max(...positions)).toBeLessThanOrEqual(1.04)
  expect(positions.some((x) => x < 0.25)).toBe(true)
  expect(positions.some((x) => x > 0.75)).toBe(true)
})

it('手机河谷里的前坡遮住后方树冠，前坡落低时重新露出来', () => {
  const t = buildTerrain('canyon', 390, 280)

  const tree = {
    x: -1.3,
    z: 3,
    ground: 0.1,
    height: 0.2,
    radius: 0.03,
    lean: 0,
  }

  t.trees = [tree]
  for (const row of t.rows) row.field.fill(290)

  const ridge = t.rows.at(-1)!

  ridge.field.fill(95)

  const fill = vi.fn()

  const ctx = new Proxy(
    { fill },
    {
      get(target, key) {
        return Reflect.get(target, key) ?? (() => {})
      },
    },
  )

  const paint = terrainPainter(ctx as unknown as CanvasRenderingContext2D, t)

  paint(0, 0, 0, 1)
  expect(fill).not.toHaveBeenCalled()
  ridge.field.fill(290)
  paint(0, 0, 0, 1)
  expect(fill).toHaveBeenCalledOnce()
})

it('手机树冠足够大时才显出两道内纹', () => {
  function crownStrokes(ratio: number) {
    const t = buildTerrain('canyon', 390, 280, ratio)

    for (const row of t.rows) row.field.fill(290)

    t.trees = [
      {
        x: -1,
        z: 3,
        ground: 0.1,
        height: 0.1,
        radius: 0.04,
        lean: 0,
        crown: Array(13).fill(1),
      },
    ]

    let treeDrawn = false
    const ink: number[] = []

    const ctx = new Proxy(
      {
        globalAlpha: 1,
        fill() {
          treeDrawn = true
        },
        stroke() {
          if (treeDrawn) ink.push(this.globalAlpha)
        },
      },
      {
        get(target, key) {
          return Reflect.get(target, key) ?? (() => {})
        },
      },
    )

    terrainPainter(ctx as unknown as CanvasRenderingContext2D, t)(0, 0, 0, 1)

    return ink.filter((alpha) => alpha === 0.2 || alpha === 0.16)
  }

  expect(crownStrokes(1)).toEqual([])
  expect(crownStrokes(2)).toEqual([0.2, 0.16])
})

it('手机河面同一机位的反光不会忽明忽暗或盖住前岸', () => {
  const terrain = buildTerrain('canyon', 390, 280)
  const lines: number[][] = []
  let path: number[] = []
  let hasTrees = false

  const ctx = new Proxy(
    {
      globalAlpha: 1,
      beginPath() {
        path = []
      },
      moveTo(x: number, y: number) {
        path.push(x, y)
      },
      lineTo(x: number, y: number) {
        path.push(x, y)
      },
      fill() {
        hasTrees = true
      },
      stroke() {
        if (hasTrees && path.length === 4)
          lines.push([...path, this.globalAlpha])
      },
    },
    {
      get(target, key) {
        return Reflect.get(target, key) ?? (() => {})
      },
    },
  )

  const paint = terrainPainter(
    ctx as unknown as CanvasRenderingContext2D,
    terrain,
  )

  function highlights(time: number) {
    lines.length = 0
    hasTrees = false
    paint(time, 0, 0, 1)

    return lines.slice()
  }

  const initial = highlights(0)

  expect(highlights(2)).toEqual(initial)
  for (const [left, y, right] of initial) {
    const column = Math.round(
      ((left + right) / 2 - terrain.left) / terrain.step,
    )

    const rim = Math.min(...terrain.rows.map((row) => row.points[column]))

    expect(y).toBeLessThanOrEqual(rim + 2)
  }
})

it('港湾的主岛贴左岸，中央留出城市天际线，右岸只有低矮的小岛', () => {
  const { rows, left, step, width, height, horizon } = buildTerrain(
    'harbour',
    1440,
    390,
  )

  function elevation(from: number, to: number) {
    let peak = 0

    for (const row of rows)
      row.points.forEach((y, i) => {
        const x = (left + (i + row.jitter[i]) * step) / width

        if (x >= from && x <= to) peak = Math.max(peak, (horizon - y) / height)
      })

    return peak
  }

  expect(elevation(0.045, 0.12)).toBeGreaterThan(0.18)
  expect(elevation(0.3, 0.64)).toBeLessThan(0.016)
  expect(elevation(0.86, 0.96)).toBeGreaterThan(0.035)
  expect(elevation(0.86, 0.96)).toBeLessThan(0.09)
})

it('港湾中央高楼的窗点分布在地平线以上的立面上', () => {
  const terrain = buildTerrain('harbour', 1440, 390)
  const floors = new Map<number, Set<number>>()

  const ctx = new Proxy(
    {
      fillRect(x: number, y: number) {
        if (x < 670 || x > 795 || y < 65 || y > 150) return

        const column = Math.round(x)

        if (!floors.has(column)) floors.set(column, new Set())

        floors.get(column)!.add(Math.round(y))
      },
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  )

  harbourSkyline(terrain)(
    ctx as unknown as CanvasRenderingContext2D,
    waterCamera(terrain.focal, 0, 0, 0, 1),
    1,
    'city',
  )
  expect(
    [...floors.values()].filter((column) => column.size >= 5).length,
  ).toBeGreaterThan(5)
})

function harbourFrame() {
  const terrain = buildTerrain('harbour', 1440, 390)
  const draw = waterSurface(terrain)
  const view = waterCamera(terrain.focal, 0, 0, 0, 1)

  return (seconds: number) => {
    const dots = new Map<number, number>()
    const edges = new Map<number, number>()
    let previous = 0

    const ctx = {
      fillRect(x: number, y: number, w: number, h: number) {
        dots.set(Number((x + w / 2).toFixed(7)), y + h / 2)
      },
      beginPath() {},
      stroke() {},
      moveTo(x: number) {
        previous = Number(x.toFixed(7))
      },
      lineTo(x: number, y: number) {
        x = Number(x.toFixed(7))
        expect(dots.get(x)).toBeCloseTo(y, 5)
        edges.set(Math.min(previous, x), Math.max(previous, x))
        previous = x
      },
    }

    draw(ctx as unknown as CanvasRenderingContext2D, seconds, view, 1)

    return { dots, edges }
  }
}

it('港湾近处的浪脊成簇延伸，潮线上保留断口', () => {
  const { dots, edges } = harbourFrame()(1)
  const ends = new Set(edges.values())
  const spans: number[] = []

  for (const start of edges.keys()) {
    if (ends.has(start) || dots.get(start)! < 270) continue

    let x = start

    while (edges.has(x)) x = edges.get(x)!
    spans.push(x - start)
  }

  expect(spans.filter((span) => span > 35).length).toBeGreaterThan(6)
  expect(Math.max(...spans)).toBeGreaterThan(140)
  expect(Math.max(...spans)).toBeLessThan(1440 * 0.7)
})

it('波峰沿固定的水面网格传播，线段与所在位置的粒子同步升降', () => {
  const sample = harbourFrame()
  const first = sample(0)
  const second = sample(1)
  const common = [...first.edges.keys()].filter((x) => second.edges.has(x))

  expect(common.length).toBeGreaterThan(300)

  const travel = common.map((x) => second.dots.get(x)! - first.dots.get(x)!)

  expect(Math.min(...travel)).toBeLessThan(-1)
  expect(Math.max(...travel)).toBeGreaterThan(1)
})

it('海港前景的采样点按参考波速先落入波谷，再随浪脊抬升', () => {
  const sample = harbourFrame()
  // 1440 × 390 画幅，第 38 排第 104 列；固定机位，只比较水位的变化。
  const x = 383.7575913

  for (const [seconds, y] of [
    [0, 361.245],
    [0.75, 362.4],
    [2, 364.181],
    [4, 352.201],
  ]) {
    expect(sample(seconds).dots.get(x)).toBeCloseTo(y, 2)
  }
})

it('高楼的倒影随水面错动，只有散开的窗点出现在水下', () => {
  const terrain = buildTerrain('harbour', 1440, 390)
  const draw = harbourSkyline(terrain)
  const view = waterCamera(terrain.focal, 0, 0, 0, 1)

  const points = (time: number) => {
    const reflected: number[][] = []

    const ctx = new Proxy(
      {
        fillRect(x: number, y: number) {
          if (y > terrain.horizon + 20) reflected.push([x, y])
        },
      },
      { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
    )

    draw(
      ctx as unknown as CanvasRenderingContext2D,
      view,
      1,
      'reflection',
      time,
    )

    return reflected
  }

  const still = points(0)

  expect(still.length).toBeGreaterThan(30)
  expect(points(1)).not.toEqual(still)
})

it('货场粒子绘景独立于海港的水面', () => {
  expect(isWater('factory')).toBe(false)
})

it('货场按山景的节奏显现，滚回页头时从左侧重新展开', () => {
  const yard = terrainMotion()
  const hills = terrainMotion()

  for (const delta of [0, 300, 725, 1025]) {
    expect(yard.advance(delta, 'factory')).toMatchObject({
      arrival: 1,
      reveal: hills.advance(delta, 'basin').reveal,
    })
  }

  yard.enter()
  expect(yard.advance(0, 'factory')).toMatchObject({ arrival: 1, reveal: 0 })
})

function yardContext(methods: Partial<CanvasRenderingContext2D> = {}) {
  const noop = () => {}

  return new Proxy(methods, {
    get: (target, key) => Reflect.get(target, key) ?? noop,
  }) as CanvasRenderingContext2D
}

function mockYardSheets(ctx: CanvasRenderingContext2D) {
  vi.stubGlobal(
    'Path2D',
    class {
      moveTo() {}
      lineTo() {}
      closePath() {}
    },
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
}

it('货场逐步显现时使用完整线稿的同一组图层', () => {
  const sheets: CanvasImageSource[] = []
  const opacity: number[] = []

  const ctx = yardContext({
    drawImage(sheet) {
      sheets.push(sheet)
      opacity.push(ctx.globalAlpha)
    },
  })

  mockYardSheets(yardContext())

  const draw = factoryPainter(ctx, 1360, 328, 1)

  draw(0, 0, 0, 1)

  const settled = sheets.slice()

  expect(settled.length).toBeGreaterThan(4)
  for (const reveal of [0.05, 0.35, 0.97, 0.99]) {
    sheets.length = opacity.length = 0
    draw(0, 0, 0, reveal)
    expect(sheets).toHaveLength(settled.length)
    sheets.forEach((sheet, i) => expect(sheet).toBe(settled[i]))
    expect(opacity.every((alpha) => alpha === 1)).toBe(true)
  }
})

it.each([390, 1360])('货场在 %i 像素宽的页头从左向右展开', (width) => {
  const clearRect = vi.fn()
  const drawImage = vi.fn()

  mockYardSheets(yardContext())

  const draw = factoryPainter(
    yardContext({ clearRect, drawImage }),
    width,
    200,
    1,
  )

  draw(0, 0, 0, 0)
  expect(clearRect).toHaveBeenCalledWith(0, 0, width, 200)
  expect(drawImage).not.toHaveBeenCalled()

  let previous = 0

  for (const reveal of [0.2, 0.5]) {
    clearRect.mockClear()
    draw(0, 0, 0, reveal)

    const [left, top, span, height] = clearRect.mock.lastCall!

    expect(left).toBeGreaterThan(previous)
    expect(left).toBeLessThan(width)
    expect([top, left + span, height]).toEqual([0, width, 200])
    previous = left
  }

  clearRect.mockClear()
  draw(0, 0, 0, 1)
  expect(clearRect.mock.calls).toEqual([[0, 0, width, 200]])
  expect(drawImage).toHaveBeenCalled()
})

it('手机与桌面绘制相同的货场线稿和粒子', () => {
  function marks(width: number, height: number) {
    let segments = 0
    let dots = 0

    mockYardSheets(
      yardContext({
        lineTo() {
          segments++
        },
        fillRect() {
          dots++
        },
      }),
    )
    factoryPainter(yardContext(), width, height, 1)(0, 0, 0, 1)

    return { segments, dots }
  }

  expect(marks(390, 196)).toEqual(marks(1360, 328))
})

it('货场两侧的坡面有密集的可见等高线，中央谷口留白', () => {
  const columns = [320, 1240, 800]
  const crossings = columns.map(() => new Set<number>())
  let previous = [0, 0]

  const ctx = yardContext({
    moveTo(x, y) {
      previous = [x, y]
    },
    lineTo(x, y) {
      const [left, top] = previous

      columns.forEach((column, i) => {
        if (left <= column && column < x) {
          const level = top + ((y - top) * (column - left)) / (x - left)

          crossings[i].add(Math.round(level))
        }
      })
    },
  })

  mockYardSheets(ctx)

  const range = prepareYardRange(yardContext(), 1360, 328, 184, 1360, 750, 1, 1)
  let row = range.next()

  while (!row.done) row = range.next()
  row.value(0, 0)
  expect(crossings[0].size).toBeGreaterThanOrEqual(24)
  expect(crossings[1].size).toBeGreaterThanOrEqual(20)
  expect(crossings[2].size).toBeLessThan(4)
})

function yardFaces() {
  type Pixel = [number, number]

  const faces: Pixel[][] = []
  let path: Pixel[] = []

  const ctx = yardContext({
    beginPath() {
      path = []
    },
    moveTo(x, y) {
      path.push([x, y])
    },
    lineTo(x, y) {
      path.push([x, y])
    },
    fill() {
      if (path.length >= 3) faces.push(path)
    },
  })

  return { ctx, faces }
}

it('两座厂房的坡面共用屋脊，右端山墙与两坡和侧墙共边', () => {
  const { ctx, faces } = yardFaces()

  mockYardSheets(ctx)
  factoryPainter(yardContext(), 1360, 328, 1)

  const gables = [...new Set(faces)].filter((face) => face.length === 3)
  const quads = faces.filter((face) => face.length === 4)

  type Pixel = (typeof faces)[number][number]

  const contains = (face: Pixel[], [x, y]: Pixel) =>
    face.some(([u, v]) => x === u && y === v)

  const adjacent = (a: Pixel, b: Pixel) =>
    quads.find((face) => contains(face, a) && contains(face, b))

  expect(gables).toHaveLength(2)
  for (const gable of gables) {
    const [front, ridge, back] = [...gable].sort(([a], [b]) => a - b)

    expect(ridge[1]).toBeLessThan(Math.min(front[1], back[1]))

    const wall = adjacent(front, back)!

    expect(wall.some(([x, y]) => x === front[0] && y > front[1])).toBe(true)
    expect(wall.some(([x, y]) => x === back[0] && y > back[1])).toBe(true)

    const frontSlope = adjacent(front, ridge)!
    const backSlope = adjacent(back, ridge)!
    const crest = frontSlope.filter((point) => contains(backSlope, point))

    expect(crest).toHaveLength(2)
    expect(contains(crest, ridge)).toBe(true)
    expect(Math.min(...crest.map(([x]) => x))).toBeLessThan(front[0])
  }
})

it('厂房窗洞与每扇装卸门的门框之间都有墙面', () => {
  const { ctx, faces } = yardFaces()

  mockYardSheets(ctx)
  factoryPainter(yardContext(), 1360, 328, 1)

  // Read openings on each front wall back from their perspective projection.
  for (const z of [59, 79]) {
    const facade = faces
      .filter((face) => face.length === 4)
      .map((face) =>
        face.map(([u, v]) => {
          const ratio = (u - 1360 * 0.65) / (328 * 2.05)
          const x = (ratio * z) / (1 - 0.18 * ratio)
          const h = 7.4 - ((v - 328 * 0.56) * (z + 0.18 * x)) / (328 * 2.05)

          return { x, h }
        }),
      )

    const openings = (sill: number, head: number) =>
      facade.filter(
        ([a, b, c, d]) =>
          [a, b].every((p) => Math.abs(p.h - sill) < 0.001) &&
          [c, d].every((p) => Math.abs(p.h - head) < 0.001),
      )

    const doors = openings(0, 2.95)
    const windows = openings(1.9, 3.4)

    expect(doors).toHaveLength(2)
    expect(windows.length).toBeGreaterThan(4)
    for (const [left, right] of windows)
      for (const [jamb, end] of doors)
        expect(Math.max(jamb.x - right.x, left.x - end.x)).toBeGreaterThan(0.25)
  }
})

it('货列最前端的低车鼻向驾驶室逐级加宽，两侧有斜切面', () => {
  const { ctx, faces } = yardFaces()

  mockYardSheets(yardContext())
  factoryPainter(ctx, 1360, 328, 1)(0, 0, 0, 1)

  // At the opening position the locomotive is closest to the viewer.
  // Its raised hood has a chamfer on either side, ahead of the cab windows.
  const hood = faces.find(
    (face) => face.length === 6 && Math.min(...face.map(([x]) => x)) > 990,
  )

  expect(hood).toBeDefined()

  const [a, b, c, , , f] = hood!

  expect(b[0] - a[0]).toBeGreaterThan(5)
  expect(c[0] - f[0]).toBeGreaterThan(b[0] - a[0])
  expect(Math.min(a[1], b[1])).toBeGreaterThan(Math.max(c[1], f[1]))
})

it('鼠标在页头之外移动时，货场与页脚接收相同的视口坐标', () => {
  const camera = terrainMotion()
  const point = vi.spyOn(camera, 'point')

  vi.spyOn(motion, 'terrainMotion').mockReturnValue(camera)
  mockYardSheets(yardContext())

  const pointer = new PointerEvent('pointermove', {
    pointerType: 'mouse',
    clientX: window.innerWidth * 0.75,
    clientY: window.innerHeight * 0.75,
  })

  for (const scene of [undefined, 'factory'] as const) {
    const view = mountLandscape(scene)

    view.intersect(true)
    point.mockClear()
    window.dispatchEvent(pointer)
    view.wrapper.unmount()
    expect(point).toHaveBeenCalledWith(0.5, 0.5)
  }
})

it.each(['summit', 'factory'] as const)(
  '%s 连续移动鼠标时每个 60 Hz 显示帧都更新',
  (scene) => {
    mockYardSheets(yardContext())

    const view = mountLandscape(scene === 'summit' ? undefined : scene)

    try {
      view.intersect(true)
      for (const now of [0, 2100, 2150]) view.tick(now)

      for (let frame = 1; frame <= 3; frame++) {
        window.dispatchEvent(
          new PointerEvent('pointermove', {
            pointerType: 'mouse',
            clientX: window.innerWidth * (0.8 + frame * 0.04),
            clientY: window.innerHeight * 0.85,
          }),
        )
        view.clear.mockClear()
        view.tick(2150 + (frame * 1000) / 60)
        expect(view.clear).toHaveBeenCalledWith(0, 0, 360, 180)
      }
    } finally {
      view.wrapper.unmount()
    }
  },
)

it('货场横移时远山在固定视线上出现新的坡面和遮挡', () => {
  const profile = new Map<number, number[]>()

  const ctx = yardContext({
    lineTo(x, y) {
      if (x < 150 || x > 450 || y > 140) return

      const levels = profile.get(x) ?? []

      levels.push(y)
      profile.set(x, levels)
    },
  })

  mockYardSheets(ctx)

  const draw = factoryPainter(ctx, 1360, 328, 1)

  function view(pan: number) {
    profile.clear()
    draw(0, pan, 0, 1)

    return new Map(profile)
  }

  const left = view(-1)
  const right = view(1)
  const common = [...left.keys()].filter((x) => right.has(x))

  expect(common.length).toBeGreaterThan(20)
  expect(common.some((x) => left.get(x)!.length !== right.get(x)!.length)).toBe(
    true,
  )

  const changes = common.map(
    (x) => Math.min(...left.get(x)!) - Math.min(...right.get(x)!),
  )

  expect(Math.max(...changes) - Math.min(...changes)).toBeGreaterThan(8)
})

it.each([390, 1360])(
  '货场在 %i 像素宽时前景的视差方向与位移和页脚相同',
  (width) => {
    const height = Math.ceil((width * 328) / 1360)
    const transform = vi.fn()
    const translate = vi.fn()

    mockYardSheets(yardContext())

    const paint = factoryPainter(
      yardContext({ transform, translate }),
      width,
      height,
      1,
    )

    paint(0, 1, 1, 1)

    const ground = transform.mock.calls.find(([, , shear]) => shear !== 0)!
    const scale = width / 1360
    const nearEdge = (height - translate.mock.calls[0][1]) / scale
    const footer = buildTerrain('summit', width, height, 1, true)
    const nearest = footer.rows.at(-1)!.distance

    expect((ground[2] * nearEdge + ground[4]) * scale).toBeCloseTo(
      (-0.34 * footer.focal) / nearest,
      5,
    )
    expect(((ground[3] - 1) * nearEdge + ground[5]) * scale).toBeCloseTo(
      (0.052 * footer.focal) / nearest,
      5,
    )
    for (const [, , shear, , dx, dy] of transform.mock.calls) {
      if (shear !== 0) continue

      expect(dx).toBeLessThan(0)
      expect(dy).toBeGreaterThan(0)
    }
  },
)

it('货场近轨和远山对同一次鼠标移动产生不同视差，镜头停下后列车继续行进', () => {
  const transform = vi.fn()
  const wheels = vi.fn()
  const ctx = yardContext({ transform, ellipse: wheels })

  mockYardSheets(yardContext())

  const height = 328
  const draw = factoryPainter(ctx, 1360, height, 1)

  draw(0, 0, 0, 1)
  transform.mockClear()
  wheels.mockClear()
  draw(0, 1, 0, 1)

  const distant = transform.mock.calls[0]

  expect(distant[2]).toBe(0)

  const rails = transform.mock.calls.find(([, , shear]) => shear !== 0)

  expect(rails).toBeDefined()

  const foregroundShift = rails![2] * height + rails![4]

  expect(Math.abs(foregroundShift)).toBeGreaterThan(Math.abs(distant[4]) + 10)

  const firstWheel = wheels.mock.calls[0].slice(0, 2)

  wheels.mockClear()
  draw(3, 1, 0, 1)
  expect(wheels.mock.calls[0].slice(0, 2)).not.toEqual(firstWheel)
})

it('窄屏货场从山脊到近轨占满页头的绘景带', () => {
  const scale = vi.fn()
  const translate = vi.fn()
  const ballast: number[] = []

  mockYardSheets(
    yardContext({
      fillRect(x, y) {
        if (x >= 0 && x <= 1360) ballast.push(y)
      },
    }),
  )
  factoryPainter(yardContext({ scale, translate }), 390, 121, 2)(0, 0, 0, 1)

  const [horizontal, vertical] = scale.mock.calls[0]
  const [left, top] = translate.mock.calls[0]

  expect(horizontal).toBe(vertical)
  // The first visible contours are about 78 px down the 328 px master print.
  expect(top + 78 * vertical).toBeLessThanOrEqual(4)
  expect(
    ballast.some((y) => top + y * vertical >= 119 && top + y * vertical <= 121),
  ).toBe(true)
  // Both the left loading sheds and the mill at 93% of the panorama stay in frame.
  expect(left + 1360 * 0.08 * horizontal).toBeGreaterThanOrEqual(0)
  expect(left + 1360 * 0.93 * horizontal).toBeLessThanOrEqual(390)
})

it('支持离屏绘制时，首帧货场不占用页面线程生成静态图层', () => {
  mockYardSheets(yardContext())

  const worker = mockFactoryWorker()
  const view = mountLandscape('factory')

  view.intersect(true)
  view.tick(20)

  expect(
    worker.postMessage.mock.calls.map(([message]) => message.type),
  ).toEqual(['init', 'frame'])
  view.wrapper.unmount()
  expect(worker.terminate).toHaveBeenCalledOnce()
})

function mockFactoryWorker() {
  const worker = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onmessage: vi.fn<(event: { data: { close(): void } | null }) => void>(),
  }

  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      transferToImageBitmap() {}
    },
  )
  vi.stubGlobal(
    'Worker',
    class {
      constructor() {
        return worker
      }
    },
  )

  return worker
}

it('货场后台绘制未结束时保留最新镜头，离开页头后释放迟到的位图', () => {
  const worker = mockFactoryWorker()
  const drawImage = vi.fn()
  const renderer = factoryRenderer(yardContext({ drawImage }), 390, 121, 2)

  for (const time of [1, 2, 3]) renderer.paint(time, 0, 0, 1)

  expect(worker.postMessage).toHaveBeenCalledTimes(2)

  const bitmap = { close: vi.fn() }

  worker.onmessage({ data: bitmap })
  expect(worker.postMessage.mock.lastCall).toEqual([
    { type: 'frame', frame: [3, 0, 0, 1] },
  ])
  expect(drawImage).toHaveBeenCalledTimes(1)
  expect(bitmap.close).toHaveBeenCalledOnce()

  renderer.dispose()
  worker.onmessage({ data: bitmap })
  expect(drawImage).toHaveBeenCalledTimes(1)
  expect(bitmap.close).toHaveBeenCalledTimes(2)
})

it('后台画布不可用时在当前页头补画用户已请求的货场', () => {
  const worker = mockFactoryWorker()

  mockYardSheets(yardContext())

  const drawImage = vi.fn()
  const renderer = factoryRenderer(yardContext({ drawImage }), 390, 121, 2)

  renderer.paint(0, 0, 0, 1)
  worker.onmessage({ data: null })
  expect(worker.terminate).toHaveBeenCalledOnce()
  expect(drawImage).toHaveBeenCalled()
  renderer.dispose()
})

it('手机等待线稿和后台时不消耗展开时间，长帧恢复后仍从左侧展开', () => {
  const worker = mockFactoryWorker()
  const view = mountLandscape('factory', true)

  try {
    view.intersect(true)
    view.tick(0)
    view.tick(2400)
    worker.onmessage({ data: { close() {} } })
    view.tick(2450)
    view.tick(2467)
    view.tick(4600)

    const [edge, , span] = view.clear.mock.lastCall!

    expect(edge).toBeGreaterThan(0)
    expect(edge).toBeLessThan(90)
    expect(edge + span).toBe(360)
  } finally {
    view.wrapper.unmount()
  }
})

function factoryOpening() {
  const opening = document.createElement('img')

  Object.defineProperties(opening, {
    naturalWidth: { value: 780 },
    naturalHeight: { value: 340 },
  })

  return opening
}

it('手机在货场后台首帧到达前，按当前展开进度绘制开场线稿', () => {
  const worker = mockFactoryWorker()
  const drawImage = vi.fn()
  const ctx = yardContext({ drawImage })
  const opening = factoryOpening()

  const renderer = factoryRenderer(ctx, 390, 121, 2, opening)

  try {
    renderer.paint(0.1, 0, 0, 0.15)
    expect(drawImage).toHaveBeenCalledWith(opening, 0, 0, 390, 170)

    const first = { width: 780, height: 242, close: vi.fn() }

    worker.onmessage({ data: first })
    drawImage.mockClear()
    renderer.paint(0.15, 0, 0, 0.2)
    expect(drawImage).toHaveBeenCalledWith(first, 0, 0, 390, 121)
  } finally {
    renderer.dispose()
  }
})

it('手机没有后台画布时先展开开场线稿，再分帧准备实时场景', () => {
  vi.stubGlobal('Worker', undefined)

  const scheduled = vi.fn<typeof requestAnimationFrame>().mockReturnValue(1)

  vi.stubGlobal('requestAnimationFrame', scheduled)

  let clock = 0

  vi.spyOn(performance, 'now').mockImplementation(() => clock++)

  const sheets = vi.fn()

  mockYardSheets(yardContext({ stroke: sheets }))

  const drawImage = vi.fn()
  const opening = factoryOpening()

  const renderer = factoryRenderer(
    yardContext({ drawImage }),
    390,
    121,
    2,
    opening,
  )

  try {
    renderer.paint(0.1, 0, 0, 0.15)
    expect(drawImage).toHaveBeenCalledWith(opening, 0, 0, 390, 170)
    expect(sheets).not.toHaveBeenCalled()
    // Each callback may enqueue the next slice. The last one presents live ink.
    for (const [prepare] of scheduled.mock.calls) prepare(0)

    expect(scheduled.mock.calls.length).toBeGreaterThan(1)
    expect(
      drawImage.mock.calls.some(
        ([source]) => source instanceof HTMLCanvasElement,
      ),
    ).toBe(true)
  } finally {
    renderer.dispose()
  }
})
