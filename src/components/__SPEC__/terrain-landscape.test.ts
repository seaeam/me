// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import TerrainLandscape from '../terrain-landscape/index.vue'
import { buildTerrain } from '../terrain-landscape/scene'
import { terrainMotion } from '../terrain-landscape/motion'
import { harbourSkyline } from '../terrain-landscape/harbour'
import { sampleRidge } from '../terrain-landscape/engraved'
import { groundHeight, riverCenter } from '../terrain-landscape/height'
import { terrainPainter } from '../terrain-landscape/paint'
import { waterCamera, waterSurface } from '../terrain-landscape/water'

it('地形离屏时暂停，返回视口复用画布，减少动效时只绘制静帧', () => {
  let intersect!: (visible: boolean) => void
  let width = 360
  let resize!: () => void
  const motion = Object.assign(new EventTarget(), { matches: false })
  const frame = vi.fn(() => 17)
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
  vi.stubGlobal('matchMedia', () => motion)
  vi.stubGlobal('requestAnimationFrame', frame)

  const cancel = vi.fn()

  vi.stubGlobal('cancelAnimationFrame', cancel)

  const wrapper = mount(TerrainLandscape)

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
  width = 390
  resize()
  expect(reset).toHaveBeenCalledTimes(2)
  expect(clear).toHaveBeenCalledTimes(2)
  wrapper.unmount()
  motion.dispatchEvent(new Event('change'))
  expect(clear).toHaveBeenCalledTimes(2)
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
