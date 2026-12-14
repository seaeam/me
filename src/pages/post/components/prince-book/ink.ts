import type { BlogLocale } from '@/features/posts/read-posts'
import { createEmblems, illustration } from './emblems'
import { inkMarks, type InkMark } from './ink-marks'
import { moments, paintMoment, type Moment } from './moments'
import { verses, type Verse } from './verses'

function dialogue(p: HTMLElement, locale: BlogLocale) {
  const quotes = locale === 'zh' ? /(“[^”]*”?)/u : /("[^"]*"?)/u
  const parts = p.textContent.split(quotes)

  if (parts.length === 1) return

  p.replaceChildren(
    ...parts.map((words, i) => {
      if (i % 2 === 0) return words

      const speech = document.createElement('span')

      speech.className = 'folio-speech'
      speech.textContent = words

      return speech
    }),
  )
}

function groupWords(el: Element, phrases: string[]) {
  el.replaceChildren(
    ...phrases.map((phrase) => {
      const span = document.createElement('span')

      span.className = 'folio-phrase'
      span.textContent = phrase

      return span
    }),
  )
}

// WebKit 在窄屏上会把居中句子的标点挤到下一行。按原句的停顿软换行。
const pauses: Record<string, string[]> = {
  orbit: ['，'],
  sunset: ['看见过'],
  rose: ['时间，'],
  well: ['着，'],
  bells: ['星星，', '一大堆'],
}

function phraseLines(p: HTMLElement, vignette: string) {
  const stops = pauses[vignette]

  if (!stops) return

  const el = p.querySelector('.folio-speech') ?? p
  const lines: string[] = []
  let rest = el.textContent

  for (const stop of stops) {
    const index = rest.indexOf(stop)

    if (index < 0) return

    const end = index + stop.length

    lines.push(rest.slice(0, end))
    rest = rest.slice(end)
  }

  groupWords(el, [...lines, rest])
}

function echo(p: HTMLElement) {
  const spoken = p.querySelector('.folio-speech')
  const parts = spoken?.textContent.match(/[^…—]+[…—]?”?/gu)

  if (!spoken || parts?.length !== 3 || parts.join('') !== spoken.textContent)
    return

  p.toggleAttribute('data-echo', true)
  groupWords(spoken, parts)
}

function locate(text: string, phrase: string, locale: BlogLocale) {
  let index = text.indexOf(phrase)

  if (locale === 'zh') return index

  while (index >= 0) {
    const before = text[index - 1] ?? ''
    const after = text[index + phrase.length] ?? ''

    if (!/[a-z]/i.test(before + after)) break

    index = text.indexOf(phrase, index + 1)
  }

  return index
}

// WebKit 允许在行内块与句号之间换行。把紧随短词的标点一起排版，
// 长句仍按原来的字间断行，不把整句变成一块。
function keepStop(mark: HTMLElement, words: TreeWalker) {
  words.currentNode = mark

  let next: Node | null

  while ((next = words.nextNode())) {
    if (mark.contains(next) || !next.textContent) continue

    const stop = next.textContent.match(/^[，。！？：；…”、,.!?"]+/u)?.[0]

    if (!stop) return

    let term = mark

    while (!term.parentElement!.contains(next)) term = term.parentElement!

    if (term.textContent !== mark.textContent) {
      mark.classList.add('folio-inline')

      return
    }

    const unit = document.createElement('span')
    const text = next as Text

    unit.className = 'folio-unit'
    text.splitText(stop.length)
    term.before(unit)
    unit.append(term, text)

    return
  }
}

// 句尾可能是一枚带图的词，也可能只是文本。只有末词随省略号保持不换行。
function keepVerseTail(verse: Element) {
  let tail = verse.lastChild

  // 分词时 splitText 会在末尾留下空文本节点。
  while (tail && !tail.textContent) tail = tail.previousSibling
  if (!tail) return

  if (tail instanceof Text) {
    const start = tail.data.lastIndexOf(' ') + 1

    if (start) tail = tail.splitText(start)
  }
  if (verse.firstChild === tail) return

  const lead = document.createElement('span')

  lead.className = 'folio-lead'
  while (verse.firstChild !== tail) lead.append(verse.firstChild!)
  verse.prepend(lead)
}

// 英文本以空格隔开省略号。保留可复制的空格，禁止在点与点之间换行。
function keepEllipses(p: HTMLElement) {
  if (!/ (?:\. \.|…)/u.test(p.textContent)) return

  const words = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
  let node: Node | null

  while ((node = words.nextNode())) {
    const text = node as Text
    const match = text.data.match(/(\S+)?(?:(?: \.){2,}| …)["']?/u)

    if (!match) continue

    const unit = document.createElement('span')
    const part = text.splitText(match.index!)

    part.splitText(match[0].length)
    unit.className = 'folio-unit'
    part.replaceWith(unit)
    unit.append(part)

    // 前一个词可能已经有自己的插画或动效。
    const term = unit.previousElementSibling

    if (match.index === 0 && !match[1] && term) {
      if (term.hasAttribute('data-verse')) keepVerseTail(term)

      unit.prepend(term)
    }

    words.currentNode = part
  }
}

function accent(
  p: HTMLElement,
  locale: BlogLocale,
  ...[passage, kind]: [InkMark, 'brush'] | [Verse, 'verse'] | [Moment, 'moment']
) {
  const [, ink, zh, en, illustrationName] = passage
  const phrase = locale === 'zh' ? zh : en

  const offset = p.textContent.indexOf(phrase)

  if (offset < 0) return false

  if (kind === 'brush' && illustrationName && locale === 'zh')
    phraseLines(p, illustrationName)

  const words = document.createTreeWalker(p, NodeFilter.SHOW_TEXT)
  let node: Node | null

  while ((node = words.nextNode())) {
    const text = node as Text
    const start = locate(text.data, phrase, locale)

    if (start < 0) continue

    const piece = text.splitText(start)
    const mark = document.createElement('span')

    piece.splitText(phrase.length)
    mark.dataset[kind] = ink
    piece.replaceWith(mark)
    mark.append(piece)
    if (kind === 'moment') {
      paintMoment(mark, passage[1])
      keepStop(mark, words)
    }
    if (illustrationName) {
      if (kind === 'brush') p.dataset.vignette = illustrationName
      else {
        const drawing = illustration(illustrationName, 180, 40)

        drawing.dataset.ending = illustrationName

        // 长段中的名句可能离段尾有一整屏，插图靠近原句所在的一端。
        const remaining = p.textContent.length - offset - phrase.length

        if (remaining > offset && remaining > (locale === 'zh' ? 50 : 135))
          p.prepend(drawing)
        else p.append(drawing)
      }
    }

    return true
  }

  return false
}

export function illuminate(root: HTMLElement, locale: BlogLocale) {
  const decorate = createEmblems(locale)
  let chapter = 0
  let sayings = verses.filter(([n]) => n === chapter)
  let scenes = moments.filter(([n]) => n === chapter)
  let pending = inkMarks.filter(([n]) => n === chapter)

  for (const el of root.querySelectorAll<HTMLElement>('p,h2')) {
    if (el.tagName === 'H2') {
      chapter++
      sayings = verses.filter(([n]) => n === chapter)
      scenes = moments.filter(([n]) => n === chapter)
      pending = inkMarks.filter(([n]) => n === chapter)
      continue
    }
    if (el.childElementCount) continue

    dialogue(el, locale)
    if (chapter === 19) echo(el)

    // 先标整句，让句内的短笔触和小画仍能定位到原文字。
    sayings = sayings.filter((passage) => !accent(el, locale, passage, 'verse'))
    pending = pending.filter((passage) => !accent(el, locale, passage, 'brush'))
    if (!el.hasAttribute('data-echo') && !el.dataset.vignette)
      scenes = scenes.filter(
        (passage) => !accent(el, locale, passage, 'moment'),
      )

    decorate(el, chapter)
    if (locale === 'en') keepEllipses(el)
  }

  if (typeof IntersectionObserver === 'undefined') return

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries)
        target.toggleAttribute('data-lit', isIntersecting)
    },
    { rootMargin: '0px 0px -6% 0px' },
  )

  for (const target of root.querySelectorAll(
    'h2,[data-moment],[data-brush="star"],[data-vignette],[data-echo],[data-emblem],[data-ending]',
  ))
    observer.observe(target)

  return () => observer.disconnect()
}
