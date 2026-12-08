import { startEmbedded } from './embedded'
import { mapLocale, yardText, type YardLocale } from './i18n'
import { bindYardLanguage, setYardText } from './i18n/document'

let locale = mapLocale(location.search)
const setLabels = bindYardLanguage(document)

setLabels(locale)

// Factory Yard by Khalid Abdi, revision 973dd956. The original engine owns
// its scene, camera and simulation clock. The article hosts the scene in a worker.
try {
  const theme = localStorage.getItem('factory-yard-theme')

  if (theme === 'light' || theme === 'dark')
    document.documentElement.dataset.theme = theme
} catch {
  // Private browsing still supports a theme for this visit.
}

const note = document.getElementById('note')!

const canvas = document.querySelector<HTMLCanvasElement>('#view')!
const embedded = window.self !== window.top
let setSignLanguage: ((locale: YardLocale) => void) | undefined
let standaloneLink: HTMLAnchorElement | undefined

if (embedded) {
  window.addEventListener(
    'message',
    ({ origin, source, data }: MessageEvent<unknown>) => {
      if (origin !== location.origin || source !== window.parent) return
      if (
        !data ||
        typeof data !== 'object' ||
        !('type' in data) ||
        data.type !== 'yard-locale' ||
        !('locale' in data) ||
        (data.locale !== 'en' && data.locale !== 'zh')
      )
        return
      if (locale === data.locale) return

      locale = data.locale
      setLabels(locale)
      setSignLanguage?.(locale)
      if (standaloneLink) standaloneLink.href = '/factory-yard/?lang=' + locale
    },
  )
}

async function loadMap() {
  if (embedded) {
    const initialLocale = locale

    setSignLanguage = await startEmbedded(canvas, initialLocale)
    if (initialLocale !== locale) setSignLanguage(locale)

    return
  }

  const { startStandalone } = await import('./standalone')

  return startStandalone(canvas, locale)
}

loadMap()
  .then(() => {
    Object.assign(window, { __yardReady: true })
    note.hidden = true
    for (const controls of document.querySelectorAll<HTMLElement>('[inert]'))
      controls.inert = false
  })
  .catch((error) => {
    console.error('Factory Yard startup', error)

    const readout = document.getElementById('readout')!

    if (readout.textContent !== yardText('no webgl', locale)) {
      setYardText(readout, 'unavailable')
      setYardText(
        document.getElementById('noteText')!,
        'The town could not be loaded.',
      )
    }

    const retry = document.createElement('button')

    retry.type = 'button'
    setYardText(retry, 'Try again')
    retry.onclick = () => {
      const url = new URL(location.href)

      url.searchParams.set('lang', locale)
      url.searchParams.set(
        'retry',
        String((Number(url.searchParams.get('retry')) || 0) + 1),
      )
      location.replace(url.href)
    }
    note.append(retry)
    if (embedded) {
      standaloneLink = document.createElement('a')

      standaloneLink.href = '/factory-yard/?lang=' + locale
      standaloneLink.target = '_blank'
      standaloneLink.rel = 'noopener'
      setYardText(standaloneLink, 'Open standalone map')
      note.append(standaloneLink)
    }

    note.hidden = false
  })
