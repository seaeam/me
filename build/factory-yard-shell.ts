import { JSDOM } from 'jsdom'
import { bindYardLanguage } from '../src/pages/post/components/factory-yard/i18n/document'

export function renderYardShell(html: string) {
  const dom = new JSDOM(html)

  try {
    const doc = dom.window.document
    const main = doc.querySelector('main')

    if (!main) throw new Error('Factory Yard requires a main element')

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
