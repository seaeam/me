import { inkRecorder } from './ink-recorder'
import { expect, it } from 'vitest'
import { tracking } from '../../prince-book/direction'

it('在最后一句话尚在时开始跟随星球，探望大人和告别留出不同的停顿', () => {
  expect(tracking(2, 0.86).next).toBeGreaterThan(0)
  expect(tracking(9, 0.87).next).toBeGreaterThan(0)
  expect(tracking(20, 0.87).next).toBe(0)
  expect(tracking(25, 0.87).next).toBe(0)
  for (let i = 2; i < 26; i++) {
    expect(tracking(i, 0.72).next).toBe(0)
    expect(tracking(i, 0.95).next).toBeGreaterThan(0)
    expect(tracking(i, 1).next).toBe(1)
  }
})

it('从沙漠到天文台、三棵大树和日落，始终只有一颗实心的 B-612', async () => {
  const { join } = await import('../../prince-book/join')

  for (const chapter of [2, 3, 4]) {
    for (const mix of [0.05, 0.31, 0.5, 0.86, 0.99]) {
      const { c, paths } = inkRecorder()
      const shot = { c, p: 0.9, time: 0, night: false }
      const ink: number[] = []

      join(chapter, mix, (alpha, draw) => {
        const start = paths.length

        draw(shot)
        if (paths.slice(start).some((d) => d.startsWith('M-98 -7')))
          ink.push(alpha)
      })
      expect(ink).toEqual([1])
    }
  }
})
it('交界处连续合成两张完整画稿，停下来仍然看得见行星', async () => {
  const { cinema } = await import('../../prince-book/film')
  const { c, images, paths } = inkRecorder()
  const { vi } = await import('vitest')

  vi.stubGlobal('devicePixelRatio', 1)

  const film = cinema({
    parentElement: { clientWidth: 1200, clientHeight: 800 },
    getContext: () => c,
  } as unknown as HTMLCanvasElement)

  film.resize()
  film.paint(19.78, 0, false)
  expect(images.length).toBeGreaterThanOrEqual(2)
  expect(paths.filter((d) => d.startsWith('M-98 -7'))).toHaveLength(1)
})
it('从日落到告别，玫瑰始终只有一根清楚的花茎，不随背景消失', async () => {
  const { join } = await import('../../prince-book/join')

  for (const chapter of [5, 6, 7]) {
    for (const u of [0.05, 0.48, 0.69, 0.97]) {
      const { c, paths } = inkRecorder()
      const shot = { c, p: 0.9, time: 0, night: false }
      const stems: number[] = []

      join(chapter, u, (opacity, draw) => {
        if (!opacity) return

        const before = paths.length

        draw(shot)
        stems.push(
          ...paths
            .slice(before)
            .filter((d) => d.startsWith('M0 0C26 -65'))
            .map(() => opacity),
        )
      })
      expect(stems).toEqual([1])
    }
  }
})
it('依次拜访六位大人时星壳和小王子只画一次，客人与编号随行星转入', async () => {
  const { join } = await import('../../prince-book/join')

  for (let chapter = 9; chapter < 14; chapter++) {
    const { c, paths } = inkRecorder()
    const shot = { c, p: 0.94, time: 0, night: false }
    const shifts: number[] = []

    join(chapter, 0.74, (alpha, draw, dx = 0) => {
      if (alpha > 0) draw(shot)
      if (alpha > 0 && alpha < 1) shifts.push(dx)
    })
    expect(paths.filter((d) => d.startsWith('M-292 5'))).toHaveLength(1)
    expect(shifts.some((x) => x > 0)).toBe(true)
  }
})
it('地理学家桌上的地球仪带入灯火，地球退远时早已看得到沙上的蛇', async () => {
  const { join } = await import('../../prince-book/join')

  for (const chapter of [14, 15]) {
    const { c, paths } = inkRecorder()
    const shot = { c, p: 0.89, time: 0, night: false }

    join(chapter, 0.5, (opacity, draw) => {
      if (opacity > 0) draw(shot)
    })
    expect(paths.some((d) => d.startsWith('M-171 0C'))).toBe(true)
    if (chapter === 15)
      expect(paths.some((d) => d.startsWith('M-185 7 Q-150'))).toBe(true)
  }
})
it('金蛇到野花、花园到麦田都由一个孩子接续，途中能看见他直起身来', async () => {
  const { join } = await import('../../prince-book/join')

  for (const index of [16, 19]) {
    const { c, paths } = inkRecorder()
    const shot = { c, p: 0.9, night: false, time: 0 }

    join(index, 0.5, (opacity, draw) => {
      if (opacity > 0) draw(shot)
    })
    expect(paths.filter((d) => d.startsWith('M-27 -53Q-26'))).toHaveLength(1)
  }
})
it('列车、卖药人、寻水、井边、矮墙的交界处都能停住，至少一层叙事主体仍清楚可见', async () => {
  const { join } = await import('../../prince-book/join')

  for (let chapter = 20; chapter <= 25; chapter++) {
    const { c, paths } = inkRecorder()
    const shot = { c, p: 0.937, night: false, time: 0 }

    join(chapter, 0.5, (alpha, draw) => {
      if (alpha >= 0.45) draw(shot)
    })
    expect(paths.length, String(chapter + 1)).toBeGreaterThan(0)
    if (chapter === 24)
      expect(paths.filter((d) => d.startsWith('M-27 -53Q-26'))).toHaveLength(1)
    if (chapter === 25)
      expect(paths.filter((d) => d.startsWith('M-369 155'))).toHaveLength(1)
  }
})
it('药丸到夜路的画面中没有两个小王子', async () => {
  const { join } = await import('../../prince-book/join')

  for (const u of [0.33, 0.48, 0.5, 0.55, 0.7]) {
    const { c, paths } = inkRecorder()
    const shot = { c, p: 0.91, night: false, time: 0 }

    join(22, u, (opacity, draw) => {
      if (opacity > 0) draw(shot)
    })

    const heads = paths.filter((d) => d.startsWith('M-30 -60Q-11'))

    expect(heads.length).toBeLessThanOrEqual(1)
  }
})
it('交接时远处铁轨在人物左侧收笔，只有人物离开才铺满画宽', async () => {
  const { railEdge } = await import('../../prince-book/direction')

  expect(railEdge(0.71)).toBeLessThan(90)
  expect(railEdge(0.9)).toBeGreaterThan(170)
  expect(railEdge(1)).toBeGreaterThan(800)
})
it('井沿出现第一帧，夜空的亮度延续上一帧', async () => {
  const { join } = await import('../../prince-book/join')
  const { carry } = await import('../../prince-book/desert')
  const { c } = inkRecorder()
  const shot = { c, p: 0.79, night: false, time: 0 }
  const sky: number[] = []

  c.fillRect = (_x, _y, w) => {
    if (w === 4400) sky.push(c.globalAlpha)
  }
  carry(shot)
  c.globalAlpha = 1
  join(23, 0, (alpha, draw) => {
    if (alpha > 0) draw(shot)
  })
  expect(sky).toHaveLength(2)
  expect(sky[0]).toBeCloseTo(sky[1])
})
it('在书展开时分帧准备纸纹和外景，每次只准备一张，已有的底图直接复用', async () => {
  const { cinema } = await import('../../prince-book/film')
  const { c } = inkRecorder()
  const film = cinema({ getContext: () => c } as unknown as HTMLCanvasElement)
  const prepare = film.prepare(false)

  expect(prepare.next().done).toBe(false)
  expect([...prepare].length).toBeGreaterThanOrEqual(3)
  expect(prepare.next().done).toBe(true)
})
it('从 B-612 到 325 全程同一位乘客，触地前不松手，候鸟先于下一章离场', async () => {
  const { join } = await import('../../prince-book/join')
  const { arrival } = await import('../../prince-book/home')

  for (const u of [0.09, 0.42, 0.6, 0.78, 0.99]) {
    const { c, paths } = inkRecorder()

    join(8, u, (alpha, draw) => {
      if (alpha > 0) draw({ c, p: 0.9, time: 0, night: false })
    })
    expect(paths.filter((d) => d.startsWith('M-27 -53Q-26'))).toHaveLength(1)
  }

  expect(arrival(0)).toMatchObject({ x: 188, y: -70, size: 0.45 })
  expect(arrival(0.51).y).toBeLessThan(10)
  expect(arrival(0.51).release).toBe(0)
  expect(arrival(0.87).y).toBe(56)
  expect(arrival(1)).toMatchObject({ x: -152, y: 56, size: 0.86, release: 1 })
})
it('末章的羊、嘴套和花按画层淡出，不让羊腿透过羊毛', async () => {
  const { silence } = await import('../../prince-book/desert')
  const { c } = inkRecorder()
  const layers: number[] = []

  silence({
    c,
    p: 0.597,
    night: false,
    time: 0,
    composite: (alpha) => layers.push(alpha),
  })
  expect(layers.some((a) => a > 0 && a < 1)).toBe(true)
})
it('沙丘上的石墙分块勾边，相邻层石缝错开，日夜使用不同的受光色', async () => {
  const { lastRidge } = await import('../../prince-book/desert')

  function draw(night: boolean) {
    const { c, paths } = inkRecorder()
    const colors = new Set<string>()

    c.createLinearGradient = (() => ({
      addColorStop(_: number, color: string) {
        colors.add(color)
      },
    })) as typeof c.createLinearGradient
    lastRidge({ c, p: 0.1, night, time: 0 })

    return { colors, paths }
  }

  const sun = draw(false)

  expect(
    new Set(sun.paths.filter((d) => d.endsWith('Z'))).size,
  ).toBeGreaterThan(10)
  expect(draw(true).colors).not.toEqual(sun.colors)
})
