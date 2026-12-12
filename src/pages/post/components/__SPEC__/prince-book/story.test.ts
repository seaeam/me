import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { journey } from '../../prince-book/timing'

it.each([
  [
    'zh',
    '献给列翁·维尔特',
    '四十三次日落',
    '狐狸',
    '皮带',
    '赶快写信告诉我，他又回来了…',
  ],
  [
    'en',
    'TO LEON WERTH',
    'forty-four times',
    'fox',
    'strap',
    'Send me word that he has come back.',
  ],
] as const)(
  '%s 版包含献词、二十七章与末页，字幕均摘自对应章节',
  async (locale, dedication, count, fox, strap, end) => {
    const { cue } = await import('../../prince-book/cues')

    const [intro, ...chapters] = readFileSync(
      'content/posts/le-petit-prince/' + locale + '.md',
      'utf8',
    )
      .trim()
      .split(/^## [^\n]+\n/gm)

    expect(intro).toContain(dedication)
    expect(chapters).toHaveLength(27)
    expect(chapters[5]).toContain(count)
    expect(chapters[20]).toContain(fox)
    expect(chapters[26]).toContain(strap)
    expect(chapters[26].endsWith(end)).toBe(true)
    chapters.forEach((body, i) => {
      expect(journey(15 + i * 2).chapter).toBe(i)

      const seen = new Set<string>()

      for (let tick = 0; tick <= 1000; tick++)
        seen.add(cue(i, tick / 1000, locale)!.text)

      let cursor = 0

      for (const line of seen) {
        const at = body.indexOf(line, cursor)

        expect(at, i + 1 + ' ' + line).toBeGreaterThanOrEqual(0)
        expect(line, i + 1 + ' ' + line).toMatch(/[。！？…：”."!?:—]$/)
        cursor = at + line.length
      }

      const exchange = [...seen].join('')

      if (locale === 'zh')
        expect(exchange.split('“').length, String(i + 1)).toBe(
          exchange.split('”').length,
        )
      else expect(exchange.split('"').length % 2, String(i + 1)).toBe(1)
    })
  },
)

it('从初遇到尾声的每章均有独立画面，拖回同一段仍对应同一场表演', async () => {
  const { shots } = await import('../../prince-book/score')

  expect(new Set(shots).size).toBe(27)
  for (let i = 26; i >= 0; i--)
    expect(shots[journey(14.4 + i * 2).chapter]).toBeTypeOf('function')
})
it('小行星上的六位大人有不同身型，地理学家和商人戴眼镜', async () => {
  const { costume } = await import('../../prince-book/visitors')
  const cast = Array.from({ length: 6 }, (_, i) => costume(325 + i))

  expect(new Set(cast.map((pose) => pose.width)).size).toBe(6)
  expect(
    cast.filter((pose) => pose.glasses).map((pose) => pose.number),
  ).toEqual([328, 330])
})
it('花根和脚跟落在小行星的弧面上，行走时影子跟着脚移动', async () => {
  const { hillside } = await import('../../prince-book/home')

  expect(hillside(-101)).toBeCloseTo(138, 0)
  expect(hillside(103)).toBeCloseTo(149, 0)
  expect(hillside(282)).toBeGreaterThan(149)
})
it('举帽时羽毛留在天幕内，柜台前留出一双手的间距', async () => {
  const { costume } = await import('../../prince-book/visitors')
  const dandy = costume(326)
  const banker = costume(328)

  expect(23 - 320 * dandy.height).toBeGreaterThan(-284)
  expect(66 - 171 * banker.width).toBeGreaterThan(-138)
})

it('相同画稿在当前主题只绘制一次，切换日夜后使用另一幅画', async () => {
  const { cacheByTheme } = await import('../../prince-book/studio')
  const paper = cacheByTheme((dark: boolean) => ({ dark }))
  const dawn = paper(false)

  expect(paper(false)).toBe(dawn)
  expect(paper(true).dark).toBe(true)
  expect(paper(false)).toBe(dawn)
})
it('想象中的家停在孩子视线前方', async () => {
  const { originMarks } = await import('../../prince-book/home')

  expect(originMarks(0.77).gaze).toBe(1)
  expect(originMarks(0.21).worldY).toBeLessThan(-70)
  expect(originMarks(0.21).worldX).toBeLessThan(100)
})
it('花茎不随开花伸缩，花冠由花托向外舒展', async () => {
  const { flowerPose } = await import('../../prince-book/home')

  expect(flowerPose(0.16).joint).toBe(flowerPose(0.94).joint)
  expect(flowerPose(0.91).span).toBeGreaterThan(flowerPose(0.2).span)
})
it('325 至 330 的手稿逐一绑定六个不同的角色，点灯人手里的杆朝向街灯', async () => {
  const { costume } = await import('../../prince-book/visitors')

  expect([325, 326, 327, 328, 329, 330].map((n) => costume(n).print)).toEqual([
    'king',
    'vain',
    'drunk',
    'merchant',
    'keeper',
    'scholar',
  ])
})
it('两趟车经过不同股道，在道岔合上前后从相反方向交错', async () => {
  const { trains } = await import('../../prince-book/desert')

  expect(trains(0.18).far).toBeGreaterThan(trains(0.46).far)
  expect(trains(0.46).near).toBeLessThan(trains(0.69).near)
  expect(Math.abs(trains(0.46).near)).toBeLessThan(375)
  expect(Math.abs(trains(0.46).far)).toBeLessThan(375)
})
it('桶的提梁离开井沿之后才向右送，回程绳子始终连在滑轮上', async () => {
  const { pail } = await import('../../prince-book/desert')

  expect(pail(0.26).x).toBe(pail(0.05).x)
  expect(pail(0.26).y).toBeLessThan(pail(0.05).y)
  expect(pail(0.42).y + 77).toBeLessThan(2)
  expect(pail(0.593).x).toBeGreaterThan(25)
  expect(pail(0.84)).toEqual(pail(0.46))
})
it('芽长出第一对叶子后才有花苞，花苞的外瓣逐层展开', async () => {
  const { flowerPose } = await import('../../prince-book/home')

  expect(flowerPose(0).bud).toBe(0)
  expect(flowerPose(0.34).bud).toBe(1)
  expect(flowerPose(0.34).span).toBeLessThan(flowerPose(0.8).span)
  expect(flowerPose(1).span).toBe(100)
})
it('离开时三座火山有前后大小，只有两座冒烟，玫瑰与人物各在一侧', async () => {
  const { departure } = await import('../../prince-book/home')
  const view = departure(0)

  expect(new Set(view.peaks.map((p) => p.height)).size).toBe(3)
  expect(view.peaks.filter((p) => p.live)).toHaveLength(2)
  expect(view.x - view.roseX).toBeGreaterThan(150)
  expect(departure(1).y).toBeLessThan(view.y)
})
it('回忆先以小王子膝高为火山标尺，再将镜头拉远到地球的山巅', async () => {
  const { ascent } = await import('../../prince-book/earth')

  const home = ascent(0.1),
    peak = ascent(0.4)

  expect(home.crater / home.size).toBeCloseTo(60)
  expect(home.climb).toBe(0)
  expect(peak.climb).toBe(1)
  expect(peak.y).toBeLessThan(-90)
})
it('花园和苹果树下各有独立的纸面底图，滚动只重画角色和风吹的麦穗', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { garden, friendship } = await import('../../prince-book/earth')
  const { c, images } = inkRecorder()

  const visit = (scene: typeof garden, p: number) => {
    images.length = 0
    scene({ c, p, time: 1, night: false })

    return images[0]
  }

  const bed = visit(garden, 0.31)

  expect(bed).toBeDefined()
  expect(visit(garden, 0.84)).toBe(bed)

  const orchard = visit(friendship, 0.35)

  expect(orchard).not.toBe(bed)
  expect(visit(friendship, 0.6)).toBe(orchard)
})
it('铁道和卖药处都有站台和车站钟，离开站台以后不再出现', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { tracks, minutes, carry } = await import('../../prince-book/desert')

  for (const scene of [tracks, minutes, carry]) {
    const { c, paths } = inkRecorder()

    scene({ c, p: 0.3, night: false, time: 1 })
    expect(paths.some((d) => d.startsWith('M0 -12V0L8 4'))).toBe(
      scene !== carry,
    )
  }
})
it('回忆里能看到 B-612 和玫瑰，小王子从火山边移到山顶', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { echo, ascent } = await import('../../prince-book/earth')
  const { c, paths } = inkRecorder()

  echo({ c, p: 0.09, time: 1, night: false })
  expect(paths.some((d) => d.startsWith('M-98 -7'))).toBe(true)
  expect(paths.some((d) => d.startsWith('M0 0C26 -65'))).toBe(true)
  expect(ascent(0.1).x).toBeGreaterThan(ascent(0.4).x)
})
it('玫瑰坡、山脉、花园和麦田的底图覆盖宽屏，左右都留出转场余量', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { echo, garden, friendship } = await import('../../prince-book/earth')
  const { thorns } = await import('../../prince-book/home')

  for (const take of [thorns, echo, garden, friendship]) {
    const { c } = inkRecorder()
    const widths: number[] = []

    c.drawImage = ((_: unknown, x: number, y: number, w: number) => {
      if (x <= -858) widths.push(w)
    }) as typeof c.drawImage
    take({ c, p: 0.52, time: 0, night: false })
    expect(widths[0]).toBeGreaterThanOrEqual(1716)
  }
})
it('终章先看到羊和空着的搭扣，随后才出现他担心的玫瑰', async () => {
  const { silence } = await import('../../prince-book/desert')
  const { inkRecorder } = await import('./ink-recorder')

  for (const p of [0.41, 0.55]) {
    const { c, paths } = inkRecorder()

    silence({ c, p, night: false, time: 0 })
    expect(paths.some((d) => d.startsWith('M-81 -43'))).toBe(true)
    expect(paths.some((d) => d.startsWith('M-8 -6L7 -6'))).toBe(true)
    expect(paths.some((d) => d.startsWith('M0 0C26 -65'))).toBe(p > 0.5)
  }
})
it('六位来客都有各自的道具，换场时不会重复画地表和旅人', async () => {
  const { inkRecorder } = await import('./ink-recorder')
  const { shots } = await import('../../prince-book/score')
  const prints = []

  for (let i = 9; i < 15; i++) {
    const { c, paths } = inkRecorder()

    shots[i]({ c, p: 0.4, time: 1, night: false, guestOnly: true })
    expect(paths.some((d) => d.startsWith('M-292 5'))).toBe(false)

    const props = paths.filter(
      (d) => d.startsWith('M-24 0') || d.startsWith('M-24 -'),
    )

    expect(props.length).toBeGreaterThan(0)
    prints.push(props[0])
  }

  expect(new Set(prints).size).toBe(6)
})
it('观星、穿行沙漠和车站均有贯穿视野的远景，过渡从原地接续', async () => {
  const { backdrop } = await import('../../prince-book/horizons')

  expect(backdrop(20.3)).toEqual({ city: 1, rail: 0, sahara: 0 })
  for (const t of [46.5, 48.7, 61, 63]) expect(backdrop(t).sahara).toBe(1)

  expect(backdrop(58).rail).toBe(1)
  expect(backdrop(55).rail).toBe(0)
  expect(backdrop(49.95).sahara).toBeLessThan(0.1)
  expect(backdrop(65).sahara).toBe(0)
})
it('地球转入夜色，地表和上空的云以不同速度经过同一条经线', async () => {
  const { rotation } = await import('../../prince-book/earth')

  expect(rotation(0).land).toBeCloseTo(0)

  const { land, cloud } = rotation(0.6)

  expect(cloud).toBeLessThan(land)
  expect(land).toBeLessThan(0)
})
