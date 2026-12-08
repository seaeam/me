import controls from './interface.json'
import places from './places.json'
import details from './details.json'
import statuses from './statuses.json'
import formats from './formats.json'

const words = new Map(
  Object.entries({ ...controls, ...places, ...details, ...statuses }),
)

export type YardLocale = 'zh' | 'en'

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A comma followed by a space starts the next item, unlike a thousands separator.
const field = '((?:(?!, ).)+?)'

const literalLength = (english: string) =>
  english.replace(/\{\d+\}/g, '').length

// Prefer a specific message ("waiting for … to load") to its shorter prefix.
const patterns = Object.entries(formats)
  .sort(([a], [b]) => literalLength(b) - literalLength(a))
  .map(([english, chinese]) => {
    const parts = english.split(/(\{\d+\})/g)

    const source = parts
      .map((part) => (part.startsWith('{') ? field : escape(part)))
      .join('')

    // Even a format beginning with a variable has a required literal, such
    // as " pallets". Skip unrelated patterns before asking the regexp engine.
    const literal = parts
      .reduce(
        (longest, part, i) =>
          i % 2 === 0 && part.length > longest.length ? part : longest,
        '',
      )
      .toLowerCase()

    return { pattern: new RegExp('^' + source + '$', 'i'), literal, chinese }
  })

function translate(text: string): string {
  const lower = text.toLowerCase()
  const exact = words.get(lower)

  if (exact !== undefined) return exact
  if (!/[a-z]/i.test(text)) return text

  // The HUD composes fields, sometimes starting with a separator (weather).
  if (text.includes(' · ')) return text.split(' · ').map(translate).join(' · ')

  for (const { pattern, literal, chinese } of patterns) {
    if (!lower.includes(literal)) continue

    const parts = pattern.exec(text)

    if (parts)
      return chinese.replace(/\{(\d+)\}/g, (_, n) =>
        translate(parts[Number(n) + 1]),
      )
  }

  if (text.includes(', ')) return text.split(', ').map(translate).join('、')

  return text
}

// A moving tag can carry the same message through hundreds of frames.
const recent = new Map<string, string>()

export function yardText(value: string, locale: YardLocale): string

export function yardText<T>(
  value: T,
  locale: YardLocale,
): T extends string ? string : T

export function yardText(value: unknown, locale: YardLocale) {
  if (locale !== 'zh' || typeof value !== 'string') return value

  const cached = recent.get(value)

  if (cached !== undefined) return cached

  const result = translate(value)

  if (recent.size >= 512) recent.clear()

  recent.set(value, result)

  return result
}

export function mapLocale(search: string): YardLocale {
  return new URLSearchParams(search).get('lang') === 'zh' ? 'zh' : 'en'
}
