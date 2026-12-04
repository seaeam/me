import { globSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { expect, it, vi } from 'vitest'

it('主站、独立演示和新增 HTML 入口自动加载同一份触屏样式', async () => {
  vi.stubEnv('CI', 'true')

  const server = await createServer({
    configFile: resolve('vite.config.ts'),
    logLevel: 'silent',
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })

  try {
    const paths = globSync('**/*.html', {
      exclude: ['node_modules', 'dist', '**/.*', '**/__SPEC__'],
    })

    const entries = paths.map((path) => [path, readFileSync(path, 'utf8')])

    entries.push([
      'new-demo/index.html',
      '<html><head></head><body></body></html>',
    ])

    for (const [path, source] of entries) {
      const html = path.startsWith('public/')
        ? source
        : await server.transformIndexHtml('/' + path, source)

      const head = html.split('</head>')[0]

      expect(head, path).toContain(
        '<link rel="stylesheet" href="/styles/touch.css"',
      )
    }
  } finally {
    await server.close()
    vi.unstubAllEnvs()
  }
})
