import {
  inject,
  onMounted,
  onScopeDispose,
  provide,
  type InjectionKey,
} from 'vue'
import { bindPanel } from '@/pages/post/components/factory-yard/presentation'
import { useCampusLocale } from './use-campus-locale'
import { useCampusScene } from './use-campus-scene'
import { useCampusSelection } from './use-campus-selection'

const pageKey: InjectionKey<ReturnType<typeof provideCampusPage>> =
  Symbol('campus page')

export function provideCampusPage() {
  const query = new URLSearchParams(location.search)
  const locale = useCampusLocale(query)
  const scene = useCampusScene(query, locale)
  const selection = useCampusSelection(scene, locale)

  const page = {
    locale,
    scene,
    routes: scene.routes,
    selection,
    showSources: query.has('sources'),
  }

  provide(pageKey, page)

  const { figure, load } = scene
  const { actions } = selection

  const previousTheme = document.documentElement.dataset.theme

  onScopeDispose(() => {
    if (previousTheme === undefined)
      delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = previousTheme
  })

  onMounted(() => {
    try {
      const stored = localStorage.getItem('factory-yard-theme')

      if (stored === 'dark' || stored === 'light')
        document.documentElement.dataset.theme = stored
    } catch {
      /* Storage can be unavailable in embedded pages. */
    }

    bindPanel((command: string, value?: string) => {
      if (command === 'action')
        actions.value.find(([label]) => label === value)?.[1]()
      if (command === 'zoomIn') figure.value?.zoomBy(1.4)
      if (command === 'zoomOut') figure.value?.zoomBy(1 / 1.4)
      if (command === 'home') figure.value?.home()
      if (command === 'pause') figure.value?.togglePause()
      if (command === 'cardFollow') figure.value?.toggleFollow()
      if (command === 'palette') figure.value?.updateInk()
      if (command === 'cardClose') figure.value?.clearSelection()
    }, scene.signal)

    void load()
  })

  return page
}

export function useCampusPage() {
  const page = inject(pageKey)

  if (!page) throw new Error('Campus interface requires its map page')

  return page
}
