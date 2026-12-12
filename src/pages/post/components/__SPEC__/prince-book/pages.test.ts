import { expect, it } from 'vitest'
import { leafStrip } from '../../prince-book/pages'

it('翻页时根部固定，沿弧长采样，外角和中线以不同相位抵达', () => {
  const mid = leafStrip(0.5, 0, 0)

  expect(mid[0].x).toBe(0)
  expect(Math.abs(mid[15].x)).toBeGreaterThan(0.05)
  expect(mid.at(-1)!.x).not.toEqual(leafStrip(0.5, 1, 0).at(-1)!.x)
  for (const t of [0, 0.12, 0.32, 0.59, 0.85, 1]) {
    const row = leafStrip(t, -1, 0)
    let length = 0

    for (let i = 1; i < row.length; i++)
      length += Math.hypot(row[i].x - row[i - 1].x, row[i].z - row[i - 1].z)

    expect(length).toBeCloseTo(2.91, 4)
  }
})
it('页根和边角都留在纸叠之上，落页后两侧保持相同拱度', () => {
  for (let i = 0; i <= 100; i++)
    for (const v of [-1, 0, 1]) {
      const strip = leafStrip(i / 100, v, 0)

      expect(Math.min(...strip.map((p) => p.z))).toBeGreaterThanOrEqual(
        -0.00001,
      )
    }

  expect(leafStrip(1, 0, 0).at(-1)!.z).toBeCloseTo(
    leafStrip(0, 0, 0).at(-1)!.z,
    4,
  )
})
it('掀页时自由角先弯，落页时末端滞后，两个阶段均保持书沟处切线平缓', () => {
  const rise = leafStrip(0.13, 0, 0)
  const fall = leafStrip(0.87, 0, 0)

  const slope = (row: typeof rise, j: number) =>
    Math.abs(row[j + 1].z - row[j].z)

  for (const row of [rise, fall])
    expect(slope(row, 54)).toBeGreaterThan(slope(row, 0) * 1.5)
})
it('合拢后整张扉页留在衬纸内侧', () => {
  const top = leafStrip(0, 0, 2)

  expect(Math.max(...top.map((p) => p.z))).toBeLessThan(0.008)
})
it('扇形书口随纸张转移改变厚度，书沟保持固定，纸面与顶层相贴', async () => {
  const { profile, fore } = await import('../../prince-book/sections')

  expect(profile(0, 0, 1, 2)).toBe(0)
  expect(profile(0.25, 0, 1, 0)).toBeGreaterThan(0.064)
  expect(profile(1, 0, 1, -2)).toBeLessThan(profile(0.25, 0, 1, 0))
  expect(profile(1, 0, 1, 2)).toBeGreaterThan(profile(1, 0, 1, -2))
  expect(fore(1, 0.2)).not.toBe(fore(4, 0.2))
  expect(fore(2, 0.4)).not.toBe(fore(2, -0.4))

  const edge = leafStrip(0, 0, 0, 1, 2)

  expect(edge.at(-1)!.z).toBeCloseTo(profile(1, 0, 1, 2), 2)
})
it('每张活动纸两面都带有故事画，跨页图案共用书沟坐标', async () => {
  const { plate } = await import('../../prince-book/plates')

  expect([2, 3, 4, 5, 6, 7, 8, 9].map((n) => plate(n).scene)).toEqual([
    'flight',
    'flight',
    'home',
    'home',
    'rose',
    'rose',
    'fox',
    'fox',
  ])
  for (const i of [2, 4, 6, 8])
    expect(plate(i).origin + 600).toBe(plate(i + 1).origin)
})

it('只提交露出的两面以及正在弯曲纸张的正反面', async () => {
  const { exposed } = await import('../../prince-book/pages')

  expect([0, 1, 2, 3, 4].filter((i) => exposed([1, 1, 0, 0], i))).toEqual([
    1, 2,
  ])
  expect([0, 1, 2, 3, 4].filter((i) => exposed([1, 1, 0.5, 0], i))).toEqual([
    1, 2, 3,
  ])
  expect([0, 1, 2, 3, 4].filter((i) => exposed([1, 1, 1, 1], i))).toEqual([
    3, 4,
  ])
})
it('扉页后的四张纸正反八幅独立插图，翻动时每面只用一次并连续编页', async () => {
  const { makeLeaves } = await import('../../prince-book/pages')
  const { inkRecorder } = await import('./ink-recorder')
  const { Group, Mesh } = await import('three')
  const { c, paths } = inkRecorder()
  const labels: string[] = []
  const starts: number[] = []

  c.fillRect = (x, y, w, h) => {
    if (x === 0 && y === 0 && w === 600 && h === 800) starts.push(paths.length)
  }

  c.fillText = (text) => {
    if (/^\d{2}$/.test(text)) labels.push(text)
  }

  const root = new Group()
  const pages = makeLeaves(root, new Group(), false)

  const textures = root.children
    .filter((child) => child instanceof Mesh)
    .map((child) => child.material)
    .map((m) => ('map' in m ? m.map : null))

  expect(new Set(textures).size).toBe(17)
  expect(labels).toEqual(
    Array.from({ length: 17 }, (_, i) => String(i + 1).padStart(2, '0')),
  )

  const { frontispiece } = await import('../../prince-book/frontispiece')

  for (let i = 0; i < 8; i++) {
    const printed = paths.slice(starts[3 + i], starts[4 + i])
    const start = paths.length

    frontispiece(c, i)
    expect(printed, '插画页 ' + (3 + i) + ' 只印自己的画').toEqual(
      paths.slice(start),
    )
  }

  pages.surface.dispose()
})
it('四张插页的八面都有独立的画面轮廓', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { vignettes } = await import('../../prince-book/frontispiece')
  const { c, paths } = inkRecorder()

  expect(vignettes).toHaveLength(8)

  const signatures = vignettes.map((paint) => {
    paths.length = 0
    paint(c)

    return paths.filter(Boolean).join('')
  })

  expect(new Set(signatures).size).toBe(8)
})
