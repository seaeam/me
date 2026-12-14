// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import MarkdownIt from 'markdown-it'
import { afterEach, expect, it, vi } from 'vitest'
import { moments } from '../../prince-book/moments'
import { illuminate } from '../../prince-book/ink'

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['zh', '“你好。”狐狸说，“再见。”', ['“你好。”', '“再见。”']],
  ['en', '"Hello," said the fox. "Goodbye."', ['"Hello,"', '"Goodbye."']],
] as const)('%s 只给引号里的话着色，保留中间的旁白', (locale, line, words) => {
  const root = document.createElement('div')
  const p = document.createElement('p')

  p.textContent = line
  root.append(p)
  illuminate(root, locale)

  expect(p.textContent).toBe(line)
  expect(
    [...p.querySelectorAll('.folio-speech')].map((s) => s.textContent),
  ).toEqual(words)
})

function book(locale: 'zh' | 'en') {
  const root = document.createElement('div')

  const source = readFileSync(
    'content/posts/le-petit-prince/' + locale + '.md',
    'utf8',
  )

  root.innerHTML = new MarkdownIt().render(source.split('---\n').at(-1)!)

  return root
}

it.each(['zh', 'en'] as const)(
  '%s 献词和各章按语境着色，不改字句、段落或章序',
  (locale) => {
    const root = book(locale)

    const lines = () =>
      Array.from(root.querySelectorAll('p,h2'), (el) => el.textContent)

    const original = lines()

    illuminate(root, locale)

    expect(lines()).toEqual(original)

    const chapters = new Set<number>()
    let chapter = 0

    for (const el of root.querySelectorAll('h2,[data-brush]')) {
      if (el.tagName === 'H2') chapter++
      else chapters.add(chapter)
    }

    expect(chapters.size).toBe(28)
    expect(root.querySelectorAll('[data-brush]')).toHaveLength(86)
    expect(root.querySelectorAll('[data-vignette]')).toHaveLength(6)
    expect(
      root.querySelector('[data-vignette="sunset"] [data-brush="sunset"]')
        ?.textContent,
    ).toBe(locale === 'zh' ? '四十三次日落' : 'sunset forty-four times')
    expect(
      root.querySelector(
        '[data-vignette="rose"] .folio-speech [data-brush="rose"]',
      )?.textContent,
    ).toBe(locale === 'zh' ? '你的玫瑰' : 'your rose')
  },
)

it.each(['zh', 'en'] as const)(
  '%s 第十九章只把山谷回答的三句话排成回声',
  (locale) => {
    const root = book(locale)
    const content = root.textContent

    illuminate(root, locale)

    const replies = [...root.querySelectorAll('p[data-echo]')]

    expect(replies).toHaveLength(3)
    for (const reply of replies)
      expect(reply.querySelectorAll('.folio-speech > span')).toHaveLength(3)

    expect(replies[2].querySelector('.folio-speech')?.textContent).toBe(
      locale === 'zh'
        ? '“我很孤独…我很孤独…我很孤独…”'
        : '"I am all alone—all alone—all alone,"',
    )
    expect(root.textContent).toBe(content)
  },
)

it('只观察有动效的小画和动作，离开视口即复位，退出阅读断开观察', () => {
  const root = document.createElement('div')
  const observe = vi.fn()
  const disconnect = vi.fn()
  let enter: (changes: { target: Element; isIntersecting: boolean }[]) => void

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: typeof enter) {
        enter = cb
      }
      observe = observe
      disconnect = disconnect
    },
  )
  root.innerHTML =
    '<h2>I</h2><p>彩色铅笔</p><p>星星</p><p>靠他们自己什么也弄不懂</p><p>原文</p>'

  const dispose = illuminate(root, 'zh')
  const mark = root.querySelector('[data-moment]')!

  expect(observe).toHaveBeenCalledWith(mark)
  expect(observe).toHaveBeenCalledWith(
    root.querySelector('[data-brush="star"]'),
  )
  expect(observe).not.toHaveBeenCalledWith(
    root.querySelector('[data-brush="pencil"]'),
  )
  expect(observe).not.toHaveBeenCalledWith(root.querySelector('[data-verse]'))
  expect(observe).not.toHaveBeenCalledWith(root.lastElementChild)
  expect(mark.hasAttribute('data-lit')).toBe(false)
  enter!([{ target: mark, isIntersecting: true }])
  expect(mark.hasAttribute('data-lit')).toBe(true)
  enter!([{ target: mark, isIntersecting: false }])
  expect(mark.hasAttribute('data-lit')).toBe(false)
  dispose?.()
  expect(disconnect).toHaveBeenCalledOnce()
})

it('英文只标出完整的 hat，不截取句首 That 的一部分', () => {
  const root = book('en')

  illuminate(root, 'en')

  const hat = [...root.querySelectorAll('[data-brush]')].find(
    (el) => el.textContent === 'hat',
  )

  expect(hat?.previousSibling?.textContent).toMatch(/queer $/)
})

it('第三章英文的停顿落在王子最后的感慨，不提前到问路时', () => {
  const root = book('en')

  illuminate(root, 'en')
  expect(root.querySelector('[data-vignette="orbit"]')?.textContent).toContain(
    'nobody can go very far',
  )
})

it('窄屏日落旁的句子分成两个意群，句末标点跟着日落', () => {
  const root = book('zh')

  illuminate(root, 'zh')

  const lines = root.querySelectorAll(
    '[data-vignette="sunset"] .folio-speech > span',
  )

  expect(Array.from(lines, (s) => s.textContent)).toEqual([
    '“一天，我看见过',
    '四十三次日落。”',
  ])
})

it.each(['zh', 'en'] as const)(
  '%s 在关键词旁画出对应的物件，区分花罩和羊的罩子',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    for (const name of ['rose', 'fox', 'globe', 'planet']) {
      const marks = root.querySelectorAll('[data-emblem="' + name + '"]')

      expect(marks.length, name).toBeGreaterThan(1)
      for (const mark of marks) {
        expect(mark.getAttribute('aria-hidden')).toBe('true')
        expect(mark.textContent).toBe('')
      }
    }

    const glass = root.querySelector('[data-emblem="globe"]')

    expect(glass?.previousSibling?.textContent).toMatch(
      locale === 'zh' ? /罩子$/ : /glass globe$/,
    )
    expect(
      root.querySelector('[data-emblem="fox"]')?.previousSibling?.textContent,
    ).toMatch(/(狐狸|fox)$/)
    expect(
      root.querySelector('[data-vignette="sheep"] [data-brush]')?.textContent,
    ).toBe(locale === 'zh' ? '画一只羊' : 'draw me a sheep')
    expect(
      root.querySelector('[data-vignette="sheep"] [data-brush] [data-brush]'),
    ).toBeNull()
  },
)

it('画羊和交给小王子箱子是不同场景，英文笔触分别对准羊和箱子', () => {
  const root = book('en')

  illuminate(root, 'en')

  const request = root.querySelector('[data-vignette="sheep"]')!

  expect(request.querySelectorAll('[data-brush]')).toHaveLength(1)
  expect(
    root.querySelector('[data-vignette="sheep"] ~ p [data-brush]')?.textContent,
  ).toBe('box')
})

it('两版词旁画的底稿与可动部分都能从本地插画中找到', () => {
  const art = new DOMParser().parseFromString(
    readFileSync(
      'src/pages/post/components/prince-book/sketches/emblems.svg',
      'utf8',
    ),
    'image/svg+xml',
  )

  const frames = new DOMParser().parseFromString(
    readFileSync(
      'src/pages/post/components/prince-book/sketches/frames.svg',
      'utf8',
    ),
    'image/svg+xml',
  )

  const references = new Set<string>()
  const layers = new Set<string>()

  for (const locale of ['zh', 'en'] as const) {
    const root = book(locale)

    illuminate(root, locale)
    for (const use of root.querySelectorAll(
      'svg[data-emblem] use, svg[data-ending] use, [data-moment] svg use',
    ))
      (use.closest('.folio-frame') ? layers : references).add(
        use.getAttribute('href')!.split('#')[1],
      )
  }

  expect([...layers].filter((id) => !frames.getElementById(id))).toEqual([])
  for (const use of frames.querySelectorAll('use'))
    expect(
      frames.getElementById(use.getAttribute('href')!.slice(1)),
    ).toBeTruthy()

  expect(references.size).toBeGreaterThan(36)
  expect([...references].filter((id) => !art.getElementById(id))).toEqual([])
})

it.each(['zh', 'en'] as const)(
  '%s 名句按语境配笔触，时间、用心、责任和井水各有不同的画面',
  (locale) => {
    const root = book(locale)
    const before = root.textContent

    illuminate(root, locale)
    expect(root.textContent).toBe(before)

    const find = (name: string) =>
      root.querySelector('[data-ending="' + name + '"]')?.closest('p')

    expect(find('hours')?.textContent).toContain(
      locale === 'zh' ? '四点钟' : "four o'clock",
    )
    expect(
      find('heart')?.querySelector('[data-verse="pulse"]')?.textContent,
    ).toContain(locale === 'zh' ? '只有用心' : 'with the heart')
    expect(find('vow')?.textContent).toContain(
      locale === 'zh' ? '负责到底' : 'responsible, forever',
    )
    expect(
      find('oasis')?.querySelector('[data-verse="water"]')?.textContent,
    ).toContain(locale === 'zh' ? '一口井' : 'a well')
    expect(root.querySelectorAll('[data-verse]')).toHaveLength(78)
    expect(root.querySelectorAll('[data-ending]')).toHaveLength(17)
  },
)

it.each(['zh', 'en'] as const)(
  '%s 长段开头的约定用时钟引入，紧贴结尾的麦浪放在段后',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    const clock = root.querySelector('[data-ending="hours"]')!
    const grain = root.querySelector('[data-ending="breeze"]')!

    expect(clock.parentElement?.firstChild === clock).toBe(true)
    expect(grain.parentElement?.lastChild === grain).toBe(true)
  },
)

it.each(['zh', 'en'] as const)(
  '%s 森林和彩铅各有场景，人物、动物和帽子用对应的小画',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    const forest = root.querySelector('[data-moment="forest"]')
    const pencils = root.querySelector('[data-moment="pencils"]')

    expect(forest?.textContent).toBe(
      locale === 'zh' ? '原始森林' : 'primeval forest',
    )
    expect(forest?.querySelector('svg[aria-hidden="true"]')).toBeTruthy()
    expect(pencils?.textContent).toBe(
      locale === 'zh' ? '彩色铅笔' : 'colored pencil',
    )
    expect(
      pencils?.querySelectorAll('.folio-glyph').length,
    ).toBeGreaterThanOrEqual(4)

    for (const name of [
      'elephant',
      'sheep',
      'prince',
      'hat',
      'volcano',
      'telescope',
      'bucket',
      'doll',
    ]) {
      const icon = root.querySelector('[data-emblem="' + name + '"]')

      expect(icon, name).toBeTruthy()
      expect(icon?.closest('[data-brush="star"]')).toBeNull()
    }

    expect(
      root.querySelector('[data-brush="prince"] [data-emblem="prince"]'),
    ).toBeTruthy()
  },
)

it.each(['zh', 'en'] as const)(
  '%s 献词和每一章都有按情境设计的细节，孤独和动作贴着对应的词',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    const chapters = new Set<number>()
    let chapter = 0
    const actual = new Set<string>()

    for (const el of root.querySelectorAll<HTMLElement>('h2,[data-moment]')) {
      if (el.tagName === 'H2') chapter++
      else {
        chapters.add(chapter)
        actual.add([chapter, el.dataset.moment, el.textContent].join('/'))
      }
    }

    expect(chapters.size).toBe(28)
    expect(
      moments.filter(
        ([n, name, zh, en]) =>
          !actual.has([n, name, locale === 'zh' ? zh : en].join('/')),
      ),
    ).toEqual([])
    expect(root.querySelector('[data-moment="alone"]')?.textContent).toBe(
      locale === 'zh' ? '孤独' : 'alone',
    )
    expect(root.querySelector('[data-moment="clap"]')?.textContent).toBe(
      locale === 'zh' ? '拍起巴掌' : 'clapped his hands',
    )
    expect(
      root.querySelector(
        '[data-moment] [data-emblem], [data-moment] [data-moment], [data-echo] [data-moment]',
      ),
    ).toBeNull()
  },
)

it.each(['zh', 'en'] as const)(
  '%s 角、火山口和花瓣与各段的描述相符',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    for (const [name, zh, en] of [
      ['ram', '公羊', 'ram'],
      ['extinct', '死火山', 'extinct volcano'],
    ]) {
      const el = root.querySelector('[data-emblem="' + name + '"]')

      expect(
        el?.previousSibling?.textContent?.endsWith(locale === 'zh' ? zh : en),
        name,
      ).toBe(true)
    }

    for (const name of ['window', 'petals', 'sunrise', 'three'])
      expect(
        root.querySelector('[data-moment="' + name + '"] svg'),
        name,
      ).toBeTruthy()
  },
)

it('英文的分隔式省略号保留空格，和前面的词一起断行', () => {
  const root = document.createElement('div')
  const line = 'The stars . . . they laugh . . .'

  root.innerHTML = '<p>' + line + '</p>'
  illuminate(root, 'en')

  expect(root.textContent).toBe(line)
  expect(
    Array.from(root.querySelectorAll('.folio-unit'), (el) => el.textContent),
  ).toEqual(['stars . . .', 'laugh . . .'])
})

it.each(['zh', 'en'] as const)(
  '%s 灯焰、口渴和墨水的动效放在各自的插画上',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    for (const name of ['light', 'thirst', 'ink']) {
      const drawing = root.querySelector('[data-moment="' + name + '"] svg')

      expect(drawing?.getAttribute('aria-hidden'), name).toBe('true')
      expect(drawing?.lastElementChild?.getAttribute('href')).toContain(
        '#scene-' + name + '-motion',
      )
    }
  },
)

it.each(['zh', 'en'] as const)(
  '%s 文字嵌在场景里，献词和各章都有对应的两侧景物',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    const chapters = new Set<number>()
    let chapter = 0

    for (const el of root.querySelectorAll<HTMLElement>('h2,[data-frame]')) {
      if (el.tagName === 'H2') {
        chapter++
        continue
      }

      chapters.add(chapter)

      const frame = el.querySelector(':scope > svg.folio-frame')

      expect(frame?.getAttribute('aria-hidden')).toBe('true')
      expect(frame?.querySelectorAll('use')).toHaveLength(3)
      expect(el.querySelector('[data-emblem],[data-moment]')).toBeNull()
      expect(el.closest('[data-vignette],[data-echo]')).toBeNull()
    }

    expect([...chapters]).toEqual(Array.from({ length: 28 }, (_, i) => i))
  },
)

it.each(['zh', 'en'] as const)(
  '%s 沙丘、玫瑰园、麦田和车窗各自围住原词，后文的夜沙与白天不同',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    for (const [name, zh, en, edge] of [
      ['dunes', '撒哈拉沙漠', 'Sahara', 'dune'],
      ['baobab', '猴面包树', 'baobabs', 'trunk'],
      ['roses', '花园', 'garden', 'briar'],
      ['orchard', '苹果树下', 'apple tree', 'apple'],
      ['grain', '麦田', 'wheat fields', 'stalks'],
      ['carriage', '玻璃窗', 'windowpanes', 'curtain'],
      ['moonlight', '月光', 'moonlight', 'night-sand'],
    ]) {
      const mark = root.querySelector('[data-frame="' + name + '"]')

      expect(mark?.textContent, name).toBe(locale === 'zh' ? zh : en)
      expect(
        mark
          ?.querySelector('.folio-frame use:nth-child(2)')
          ?.getAttribute('href'),
      ).toContain('#' + edge)
    }
  },
)

it.each(['zh', 'en'] as const)(
  '%s 已经围住词语的主体，不在同段重复悬挂同一枚小画',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    for (const [frame, icon] of [
      ['cellar', 'bottle'],
      ['lava', 'volcano'],
      ['grain', 'wheat'],
      ['listen', 'bell'],
    ]) {
      const p = root
        .querySelector('[data-frame="' + frame + '"]')!
        .closest('p')!

      expect(p.querySelector('[data-emblem="' + icon + '"]'), frame).toBeNull()
    }
  },
)

it.each(['zh', 'en'] as const)(
  '%s 情绪、判断和回忆各有对应的场景',
  (locale) => {
    const root = book(locale)

    illuminate(root, locale)

    for (const [zh, en, edge] of [
      ['苦闷', 'so sad', 'drops'],
      ['短暂', 'ephemeral', 'falling'],
      ['赞美', 'praise', 'laurel'],
      ['审判自己', 'judge yourself', 'scale'],
      ['圣诞树', 'Christmas tree', 'pine'],
      ['古老的房子', 'old house', 'house'],
      ['开着花', 'a-bloom', 'stars'],
    ]) {
      const text = locale === 'zh' ? zh : en

      const mark = [...root.querySelectorAll('[data-frame]')].find(
        (el) => el.textContent === text,
      )

      expect(
        mark
          ?.querySelector('.folio-frame use:nth-child(2)')
          ?.getAttribute('href'),
        text,
      ).toContain('#' + edge)
    }
  },
)

it('英文名句能在中间换行，最后一个词和省略号仍排在一起', () => {
  const root = book('en')

  illuminate(root, 'en')

  const unit = [...root.querySelectorAll('.folio-unit')].find(
    (el) => el.textContent === 'she has tamed me . . ."',
  )!

  expect(unit).toBeTruthy()
  expect(unit.querySelector('.folio-lead')?.textContent).toBe('she has tamed ')
  expect(unit.querySelector('[data-verse]')?.lastChild?.textContent).toBe('me')
})
