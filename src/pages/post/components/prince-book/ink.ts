import type { BlogLocale } from '@/features/posts/read-posts'
import { createEmblems, illustration } from './emblems'
import { inkMarks, type InkMark } from './ink-marks'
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

function accent(
  p: HTMLElement,
  locale: BlogLocale,
  [, ink, zh, en, illustrationName]: InkMark | Verse,
  kind: 'brush' | 'verse',
) {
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
  let pending = inkMarks.filter(([n]) => n === chapter)

  for (const el of root.querySelectorAll<HTMLElement>('p,h2')) {
    if (el.tagName === 'H2') {
      chapter++
      sayings = verses.filter(([n]) => n === chapter)
      pending = inkMarks.filter(([n]) => n === chapter)
      continue
    }
    if (el.childElementCount) continue

    dialogue(el, locale)
    if (chapter === 19) echo(el)

    // 先标整句，让句内的短笔触和小画仍能定位到原文字。
    sayings = sayings.filter((passage) => !accent(el, locale, passage, 'verse'))
    pending = pending.filter((passage) => !accent(el, locale, passage, 'brush'))
    decorate(el, chapter)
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
    'h2,[data-brush],[data-vignette],[data-echo],[data-emblem],[data-ending],[data-verse]',
  ))
    observer.observe(target)

  return () => observer.disconnect()
}
