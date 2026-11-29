import 'virtual:uno.css'
import './styles/base.css'
import './styles/prose.css'
import './components/github-issue/style.css'
import NProgress from 'nprogress'
import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { createBlogI18n } from './features/posts/i18n'
import { routes } from './router/routes'

export const createApp = ViteSSG(
  App,
  {
    routes,
    scrollBehavior(to, _from, saved) {
      if (saved) return saved

      const target = to.hash && document.getElementById(to.hash.slice(1))

      return target ? { el: target } : { top: 0 }
    },
  },
  ({ app, router, isClient }) => {
    app.use(createBlogI18n())

    if (!isClient) return

    NProgress.configure({ showSpinner: false })
    router.beforeEach((_to, from) => {
      if (from.matched.length) NProgress.start()
    })
    router.afterEach(() => NProgress.done())
  },
)
