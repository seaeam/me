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
