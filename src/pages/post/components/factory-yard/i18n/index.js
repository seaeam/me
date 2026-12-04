import controls from './interface.json'
import places from './places.json'
import details from './details.json'
import statuses from './statuses.json'
import formats from './formats.json'

const words = new Map(
  Object.entries({ ...controls, ...places, ...details, ...statuses }),
)

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A comma followed by a space starts the next item, unlike a thousands separator.
const field = '((?:(?!, ).)+?)'
const literalLength = (english) => english.replace(/\{\d+\}/g, '').length

// Prefer a specific message ("waiting for … to load") to its shorter prefix.
const patterns = Object.entries(formats)
  .sort(([a], [b]) => literalLength(b) - literalLength(a))
  .map(([english, chinese]) => {
    const source = english
      .split(/(\{\d+\})/g)
      .map((part) => (part.startsWith('{') ? field : escape(part)))
      .join('')

    return [new RegExp('^' + source + '$', 'i'), chinese]
  })

function translate(text) {
  const exact = words.get(text.toLowerCase())

  if (exact !== undefined) return exact
  if (!/[a-z]/i.test(text)) return text

  // The HUD composes fields, sometimes starting with a separator (weather).
  if (text.includes(' · ')) return text.split(' · ').map(translate).join(' · ')

  for (const [pattern, format] of patterns) {
    const parts = pattern.exec(text)

    if (parts)
      return format.replace(/\{(\d+)\}/g, (_, n) =>
        translate(parts[Number(n) + 1]),
      )
  }

  if (text.includes(', ')) return text.split(', ').map(translate).join('、')

  return text
}

// A moving tag can carry the same message through hundreds of frames.
const recent = new Map()

export function yardText(value, locale) {
  if (locale !== 'zh' || typeof value !== 'string') return value
  if (recent.has(value)) return recent.get(value)

  const result = translate(value)

  if (recent.size >= 512) recent.clear()

  recent.set(value, result)

  return result
}

export function mapLocale(search) {
  return new URLSearchParams(search).get('lang') === 'zh' ? 'zh' : 'en'
}
