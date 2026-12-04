import { yardText } from './index'

// Keep the simulation's original messages alongside the live nodes. Switching
// languages can then update even a paused or offscreen figure without a tick.
const messages = new WeakMap()

function remember(node, property, source) {
  if (!messages.has(node)) messages.set(node, {})

  messages.get(node)[property] = source
}

function render(node, property, source) {
  const zh = node.ownerDocument.documentElement.lang === 'zh-CN'
  const value = yardText(source, zh ? 'zh' : 'en')

  if (node[property] !== value) node[property] = value
}

export function setYardText(node, source, property = 'textContent') {
  remember(node, property, source)
  render(node, property, source)
}

export function bindYardLanguage(doc) {
  for (const node of doc.querySelectorAll(
    '#figure-number, .sites button, .cap .fine, .cap .coarse, #readout, #noteText, #cardFollow',
  ))
    remember(node, 'textContent', node.textContent.trim())

  for (const node of doc.querySelectorAll('[title]'))
    remember(node, 'title', node.title)

  for (const node of doc.querySelectorAll('[aria-label]'))
    remember(node, 'ariaLabel', node.getAttribute('aria-label'))

  return (locale) => {
    doc.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
    for (const node of doc.body.querySelectorAll('*')) {
      const labels = messages.get(node)

      if (labels)
        for (const [property, source] of Object.entries(labels))
          render(node, property, source)
    }
  }
}
