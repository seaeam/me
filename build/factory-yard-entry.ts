import type { Plugin } from 'vite'

const directory = 'src/pages/post/components/factory-yard'
const route = '/factory-yard/'
const entry = directory + '/index.html'

export function factoryYardEntry(): Plugin {
  return {
    name: 'factory-yard-entry',
    enforce: 'post',
    config(_, { isSsrBuild }) {
      if (!isSsrBuild)
        return { build: { rollupOptions: { input: { yard: entry } } } }
    },
    configureServer({ middlewares }) {
      middlewares.use((req, res, next) => {
        const { pathname, search } = new URL(req.url ?? '/', 'http://localhost')

        if (pathname === '/factory-yard') {
          res.writeHead(302, { Location: route + search }).end()

          return
        }

        if (pathname.startsWith(route))
          req.url =
            '/' + directory + '/' + pathname.slice(route.length) + search

        next()
      })
    },
    generateBundle(_, bundle) {
      // Vite 默认按 HTML 的源码路径输出。公开地址由地图链接决定。
      const document = bundle[entry]

      if (!document) return

      delete bundle[entry]
      document.fileName = 'factory-yard/index.html'
      bundle[document.fileName] = document
    },
  }
}
