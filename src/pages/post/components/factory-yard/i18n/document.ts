import { yardText, type YardLocale } from './index'

// Keep the simulation's original messages alongside the live nodes. Switching
// languages can then update even a paused or offscreen figure without a tick.
type Property = 'textContent' | 'ariaLabel' | 'title'

const messages = new WeakMap<HTMLElement, Map<Property, string>>()

function remember(node: HTMLElement, property: Property, source: string) {
  const labels = messages.get(node) ?? new Map<Property, string>()

  labels.set(property, source)
  messages.set(node, labels)
}

function render(node: HTMLElement, property: Property, source: string) {
  const zh = node.ownerDocument.documentElement.lang === 'zh-CN'
  const value = yardText(source, zh ? 'zh' : 'en')

  if (node[property] !== value) node[property] = value
}

export function setYardText(
  node: HTMLElement,
  source: string | null | undefined,
  property: Property = 'textContent',
) {
  remember(node, property, source ?? '')
  render(node, property, source ?? '')
}

export function bindYardLanguage(doc: Document) {
  // 首帧可能已经是中文，后续切换仍从同一份英文消息翻译。
  const source =
    doc.querySelector<HTMLTemplateElement>('#yard-source')?.content ?? doc.body

  function bind(
    selector: string,
    property: Property,
    read: (node: HTMLElement) => string,
  ) {
    const originals = source.querySelectorAll<HTMLElement>(selector)

    doc.body.querySelectorAll<HTMLElement>(selector).forEach((node, i) => {
      remember(node, property, read(originals[i]))
    })
  }

  bind(
    '#figure-number, .sites button, .cap .fine, .cap .coarse, #readout, #noteText, #cardFollow',
    'textContent',
    (node) => node.textContent.trim(),
  )
  bind('[title]', 'title', (node) => node.title)
  bind(
    '[aria-label]',
    'ariaLabel',
    (node) => node.getAttribute('aria-label') ?? '',
  )

  return (locale: YardLocale) => {
    doc.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
    for (const node of doc.body.querySelectorAll<HTMLElement>('*')) {
      const labels = messages.get(node)

      if (labels)
        for (const [property, source] of labels) render(node, property, source)
    }
  }
}
