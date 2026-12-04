import { startEmbedded } from './embedded'
import { mapLocale, yardText } from './i18n'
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

const note = document.getElementById('note')

const canvas = document.getElementById('view')
const embedded = window.self !== window.top
let setSignLanguage
let standaloneLink

if (embedded) {
  window.addEventListener('message', ({ origin, source, data }) => {
    if (origin !== location.origin || source !== window.parent) return
    if (data?.type !== 'yard-locale' || !['en', 'zh'].includes(data.locale))
      return
    if (locale === data.locale) return

    locale = data.locale
    setLabels(locale)
    setSignLanguage?.(locale)
    if (standaloneLink) standaloneLink.href = '/factory-yard/?lang=' + locale
  })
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
    window.__yardReady = true
    note.hidden = true
    for (const controls of document.querySelectorAll('[inert]'))
      controls.inert = false
  })
  .catch((error) => {
    console.error('Factory Yard startup', error)

    const readout = document.getElementById('readout')

    if (readout.textContent !== yardText('no webgl', locale)) {
      setYardText(readout, 'unavailable')
      setYardText(
        document.getElementById('noteText'),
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
