import { JSDOM } from 'jsdom'
import { bindYardLanguage } from '../src/pages/post/components/factory-yard/i18n/document.js'

export function renderYardShell(html) {
  const dom = new JSDOM(html)

  try {
    const doc = dom.window.document
    const main = doc.querySelector('main')
    const en = doc.createElement('template')
    const zh = doc.createElement('template')

    en.id = 'yard-source'
    zh.id = 'yard-zh'
    en.content.append(main.cloneNode(true))
    bindYardLanguage(doc)('zh')
    main.replaceWith(en, zh)
    zh.content.append(main)
    doc.documentElement.lang = 'en'

    return dom.serialize()
  } finally {
    dom.window.close()
  }
}
