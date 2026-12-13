import { it, expect } from 'vitest'
import { cue } from '../../prince-book/cues'
import { passages } from '../../prince-book/passages'
import { playhead, duration } from '../../prince-book/timing'

it('绘画停在帽子时不提前透露大象，反向滚动还原原话', () => {
  expect(cue(0, 0.39, 'zh')?.text).toContain('帽子')
  expect(cue(0, 0.39, 'en')?.text).toContain('hat')
  expect(cue(0, 0.39, 'zh')?.text).not.toContain('象')
  expect(cue(0, 0.59, 'zh')?.text).toContain('象')
})
it('开书与翻页延长三屏，完整倒放后留出一屏尾声', () => {
  expect(playhead(1.5)).toBe(1.5)
  expect(playhead(4.5)).toBe(3)
  expect(playhead(17)).toBe(14)
  expect(playhead(duration - 18)).toBeCloseTo(68)
  expect(playhead(duration - 8.5)).toBeCloseTo(77.5)
  expect(playhead(duration - 2.5)).toBeCloseTo(80.5)
  expect(playhead(duration)).toBeCloseTo(83)
})

it('飞机落地后，先有声音才看见孩子，三次试画后才能看见箱子', async () => {
  const { meeting, sheep } = await import('../../prince-book/encounter')

  expect(meeting(0.3).walk).toBe(0)
  expect(meeting(0.42).walk).toBeGreaterThan(0.8)
  expect(sheep(0.42).drawn).toBe(0)
  expect(cue(1, 0.32, 'zh')?.text).toContain('羊')
  expect(cue(1, 0.73, 'zh')?.text).not.toContain('箱')
  expect(cue(1, 0.86, 'zh')?.text).toContain('箱')
})

it('每一章中英文对白分步出现，数字和顺序都能在反向滚动时复现', () => {
  for (let chapter = 0; chapter < 27; chapter++) {
    const lines = new Map<string, string>()

    for (let j = 100; j >= 0; j--) {
      const en = cue(chapter, j / 100, 'en')
      const zh = cue(chapter, j / 100, 'zh')

      expect(en?.text).toBeTruthy()
      expect(zh?.alpha).toBe(en?.alpha)
      lines.set(zh!.text, en!.text)
    }

    expect(lines.size).toBeGreaterThanOrEqual(3)
  }
})
it('衔接的终点与下一场开头一致，画面在停顿时不重置', async () => {
  const { tracking } = await import('../../prince-book/direction')

  expect(tracking(3, 0.36).next).toBe(0)
  expect(tracking(9, 1).next).toBe(1)
  expect(tracking(9, 0.94).next).toBeGreaterThan(0.1)
  expect(tracking(26, 0.95).next).toBe(0)
})
it('换景时纸面和视点保持稳定，两个主体不会叠在同一处', async () => {
  const { exposure } = await import('../../prince-book/direction')

  for (const p of [0, 0.25, 0.5, 0.75, 1]) {
    const { outgoing, incoming } = exposure(p)

    expect(outgoing * incoming).toBe(0)
    expect(outgoing).toBeCloseTo(exposure(1 - p).incoming)
  }

  expect(exposure(0).outgoing).toBe(1)
})
it('在小行星之间换人时，小王子和星球保留在原处，编号跟随来访者', async () => {
  const { tracking } = await import('../../prince-book/direction')

  for (let i = 9; i < 14; i++) expect(tracking(i, 0.957).sameStage).toBe(true)

  expect(tracking(14, 0.957).sameStage).toBe(false)
  expect(tracking(6, 0.95).sameStage).toBe(true)
  expect(tracking(12, 0.8).next).toBe(0)
  expect(tracking(12, 0.9).next).toBeGreaterThan(0)
})
it('日落、花罩和起飞接到下一幕之前，移到下方的星球没有压住尾句', () => {
  for (const ch of [5, 7, 8]) {
    expect(cue(ch, 0.81, 'en')!.alpha).toBeGreaterThan(0.95)
    expect(cue(ch, 0.9, 'zh')!.alpha).toBeCloseTo(0)
  }
})
it('地球移向画面上方及山顶出现之前收住天际的字', () => {
  for (const ch of [15, 17]) {
    expect(cue(ch, 0.78, 'en')!.alpha).toBeGreaterThan(0.95)
    expect(cue(ch, 0.888, 'zh')!.alpha).toBeCloseTo(0)
  }
})
it('天文学家的尾句在孩子的头发进入字幕区之前收尾', () => {
  expect(cue(3, 0.82, 'zh')!.alpha).toBe(1)
  expect(cue(3, 0.918, 'en')!.alpha).toBe(0)
})

it('日落的原因与追问前后相接，交谈中间不会闪成空行', () => {
  const dialogue = new Set<string>()

  for (let i = 4; i <= 81; i++) {
    const beat = cue(5, i / 100, 'zh')!

    dialogue.add(beat.text)
    expect(beat.alpha).toBeGreaterThan(0.98)
  }

  expect([...dialogue].join('')).toMatch(
    /四十三次日落.*苦闷.*四十三次.*苦闷？.*没有回答/,
  )
})

it('驯服之后再告别，先交代金发和麦田的联系，再揭示玫瑰的意义', () => {
  const lines = new Set<string>()

  for (let i = 0; i <= 500; i++) lines.add(cue(20, i / 500, 'zh')!.text)

  expect([...lines].join('')).toMatch(
    /金黄色的头发.*使我想起你.*驯服了狐狸.*会哭.*麦子颜色.*用心.*玫瑰负责/,
  )
})

it('挪动椅子的长句比下一句有更多阅读距离，随后才说出日落次数', () => {
  const distanceAt = (target: number) => {
    let left = 0,
      right = duration

    for (let i = 0; i < 30; i++) {
      const middle = (left + right) / 2

      if (playhead(middle) < target) left = middle
      else right = middle
    }

    return right
  }

  const chair = passages[5].findIndex(([, zh]) => zh.includes('挪动'))

  const [start, next, sunset] = passages[5]
    .slice(chair, chair + 3)
    .map(([at]) => distanceAt(24 + 2 * at))

  expect(sunset - next).toBeGreaterThanOrEqual(0.3)
  expect(next - start).toBeGreaterThan(sunset - next)
  expect(cue(5, (playhead(sunset) - 24) / 2, 'zh')!.text).toContain(
    '四十三次日落',
  )
})

it('进入换景前，日落一章的最后一句也有足够的滚动距离读完', () => {
  let shown = 0

  for (let i = 0; i < duration * 100; i++) {
    const t = playhead(i / 100)

    if (t >= 24 && t < 26) {
      const beat = cue(5, (t - 24) / 2, 'zh')!

      if (beat.text === '小王子没有回答。' && beat.alpha > 0.9) shown++
    }
  }

  expect(shown).toBeGreaterThanOrEqual(27)
})

it('画三只羊和箱子各留出足够的滚动距离，短旁白也能看清笔尖的移动', async () => {
  const { sheep } = await import('../../prince-book/encounter')
  const frames = [0, 0, 0, 0]

  for (let step = 1700; step < duration * 100; step++) {
    const t = playhead(step / 100)

    if (t >= 18) break
    if (t < 16) continue

    const { attempt, drawn } = sheep((t - 16) / 2)

    if (drawn > 0 && drawn < 1) frames[attempt]++
  }

  for (const count of frames) expect(count).toBeGreaterThanOrEqual(80)
})

it('滚动版保留各章，字幕不超过原来的一半，开合书也计入总距离', () => {
  expect(passages).toHaveLength(27)
  expect(passages.flat().length).toBeLessThanOrEqual(184)
  expect(duration).toBeLessThan(140)
  for (const chapter of passages) {
    expect(chapter[0][0]).toBe(0)
    for (let i = 1; i < chapter.length; i++)
      expect(chapter[i][0]).toBeGreaterThan(chapter[i - 1][0])
  }
})

it.each([
  {
    locale: 'zh',
    threads: [
      /学会了开飞机.*撒哈拉沙漠.*画一只羊.*箱子.*认识了小王子.*B612/,
      /独一无二.*五千朵.*狐狸.*建立联系.*金黄色.*用心.*花费了时间.*负责/,
      /最后一滴水.*找一口井.*黎明.*嘴套.*回家.*会笑的星星.*六年.*他又回来了/,
    ],
  },
  {
    locale: 'en',
    threads: [
      /pilot airplanes.*Sahara.*draw me a sheep.*box.*acquaintance.*B-612/,
      /only one.*five thousand.*fox.*establish ties.*gold.*heart.*time.*responsible/,
      /last drop.*well.*daybreak.*muzzle.*home.*stars that can laugh.*six years.*he has come back/,
    ],
  },
])(
  '$locale 精简后仍能从相遇读到告别，玫瑰与羊的伏笔都有照应',
  ({ locale, threads }) => {
    const story = passages
      .flat()
      .map(([, zh, en]) => (locale === 'zh' ? zh : en))
      .join(' ')

    for (const pattern of threads)
      expect(pattern.test(story), pattern.source).toBe(true)
  },
)

it('玫瑰先说出爱意，小王子才随候鸟升空', () => {
  expect(cue(8, 0.345, 'zh')!.text).toContain('我爱你')
  expect(cue(8, 0.345, 'en')!.text).toContain('I love you')
  expect(cue(8, 0.72, 'zh')!.text).toContain('哭')
})
