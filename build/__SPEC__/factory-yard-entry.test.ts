import { createServer } from 'vite'
import { expect, it } from 'vitest'
import { factoryYardEntry } from '../factory-yard-entry'

it('开发服务器通过独立地图地址提供画布和启动模块', async () => {
  const server = await createServer({
    configFile: false,
    plugins: [factoryYardEntry()],
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  })

  try {
    await server.listen()

    const url = new URL('factory-yard/?lang=zh', server.resolvedUrls!.local[0])
    const response = await fetch(url)
    const html = await response.text()

    expect(response.status).toBe(200)
    expect(html).toContain('id="view"')

    const source = html.match(/<script[^>]+src="([^"]*main\.js)"/)?.[1]

    expect(source).toBeTruthy()

    const script = await fetch(new URL(source!, url))

    expect(script.status).toBe(200)
    expect(script.headers.get('content-type')).toContain('javascript')
  } finally {
    await server.close()
  }
})

it('校园地图带查询参数的入口能独立打开', async () => {
  const server = await createServer({
    configFile: false,
    plugins: [factoryYardEntry()],
    logLevel: 'silent',
    server: { host: '127.0.0.1', port: 0, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  })

  try {
    await server.listen()

    const url = new URL('cqupt-campus?lang=en', server.resolvedUrls!.local[0])
    const response = await fetch(url)

    expect(new URL(response.url).pathname).toBe('/cqupt-campus/')
    expect(new URL(response.url).search).toBe('?lang=en')

    const html = await response.text()

    expect(html).toContain('重庆邮电大学')

    const entry = html.match(/<script[^>]+src="([^"]*main\.ts)"/)?.[1]

    expect(entry).toBeTruthy()

    const boot = await fetch(new URL(entry!, response.url))

    expect(boot.ok).toBe(true)
    expect(boot.headers.get('content-type')).toContain('javascript')
  } finally {
    await server.close()
  }
})
