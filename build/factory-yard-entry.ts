import type { Plugin } from 'vite'

const yardDirectory = 'src/pages/post/components/factory-yard'

const maps = [
  { slug: 'factory-yard', directory: yardDirectory },
  { slug: 'cqupt-campus', directory: 'src/components/cqupt-campus' },
]

export function factoryYardEntry(): Plugin {
  return {
    name: 'factory-yard-entry',
    enforce: 'post',
    config(_, { isSsrBuild }) {
      if (isSsrBuild) return

      const input = Object.fromEntries(
        maps.map(({ slug, directory }) => [slug, directory + '/index.html']),
      )

      return { build: { rollupOptions: { input } } }
    },
    configureServer({ middlewares }) {
      middlewares.use((req, res, next) => {
        const { pathname, search } = new URL(req.url ?? '/', 'http://localhost')

        for (const { slug, directory } of maps) {
          const route = '/' + slug + '/'

          if (pathname === '/' + slug) {
            res.writeHead(302, { Location: route + search }).end()

            return
          }

          if (pathname.startsWith(route)) {
            req.url =
              '/' + directory + '/' + pathname.slice(route.length) + search
            break
          }
        }

        next()
      })
    },
    async transformIndexHtml(html, { filename }) {
      if (!filename.endsWith('/' + yardDirectory + '/index.html')) return

      const { renderYardShell } = await import('./factory-yard-shell.js')

      return renderYardShell(html)
    },
    generateBundle(_, bundle) {
      for (const { slug, directory } of maps) {
        const entry = directory + '/index.html'
        const document = bundle[entry]

        if (!document) continue

        delete bundle[entry]
        document.fileName = slug + '/index.html'
        bundle[document.fileName] = document
      }
    },
  }
}
