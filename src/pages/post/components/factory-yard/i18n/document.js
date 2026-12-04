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
  // 首帧可能已经是中文，后续切换仍从同一份英文消息翻译。
  const source = doc.getElementById('yard-source')?.content ?? doc.body

  function bind(selector, property, read) {
    const originals = source.querySelectorAll(selector)

    doc.body.querySelectorAll(selector).forEach((node, i) => {
      remember(node, property, read(originals[i]))
    })
  }

  bind(
    '#figure-number, .sites button, .cap .fine, .cap .coarse, #readout, #noteText, #cardFollow',
    'textContent',
    (node) => node.textContent.trim(),
  )
  bind('[title]', 'title', (node) => node.title)
  bind('[aria-label]', 'ariaLabel', (node) => node.getAttribute('aria-label'))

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
