import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'
import { expect, it } from 'vitest'
import { factoryYardEntry } from '../factory-yard-entry'
import { bindYardLanguage } from '../../src/pages/post/components/factory-yard/i18n/document'

it('地图模块下载前就显示 URL 指定的语言，启动后仍能原地切换', async () => {
  const source = 'src/pages/post/components/factory-yard/index.html'

  const server = await createServer({
    configFile: false,
    plugins: [factoryYardEntry()],
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })

  try {
    const html = await server.transformIndexHtml(
      '/' + source,
      readFileSync(resolve(source), 'utf8'),
    )

    for (const locale of ['zh', 'en']) {
      // 仅执行 HTML 内联脚本，让模块下载一直处于等待状态。
      const dom = new JSDOM(html, {
        url: 'http://localhost/factory-yard/?lang=' + locale,
        runScripts: 'dangerously',
      })

      try {
        const doc = dom.window.document

        const labels = () => [
          doc.documentElement.lang,
          doc.querySelector('.sites button')!.textContent!.trim(),
          doc.getElementById('noteText')!.textContent,
          doc.getElementById('readout')!.textContent,
          doc.getElementById('zoomIn')!.getAttribute('aria-label'),
        ]

        const zh = ['zh-CN', '工厂', '正在绘制小镇……', '载入中', '放大']
        const en = ['en', 'Factory', 'Drawing the town…', 'loading', 'Zoom in']

        expect(labels()).toEqual(locale === 'zh' ? zh : en)

        const setLocale = bindYardLanguage(doc)

        setLocale('en')
        expect(labels()).toEqual(en)
        setLocale('zh')
        expect(labels()).toEqual(zh)
      } finally {
        dom.window.close()
      }
    }
  } finally {
    await server.close()
  }
})
