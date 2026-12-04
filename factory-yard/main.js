import { startEmbedded } from './embedded'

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

async function loadMap() {
  if (embedded) return startEmbedded(canvas)

  const { startStandalone } = await import('./standalone')

  return startStandalone(canvas)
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

    if (readout.textContent !== 'no webgl') {
      readout.textContent = 'unavailable'
      note.textContent = 'The town could not be loaded.'
    }

    const retry = document.createElement('button')

    retry.type = 'button'
    retry.textContent = 'Try again'
    retry.onclick = () => {
      const url = new URL(location.href)

      url.searchParams.set(
        'retry',
        String((Number(url.searchParams.get('retry')) || 0) + 1),
      )
      location.replace(url.href)
    }
    note.append(retry)
    if (embedded) {
      const link = document.createElement('a')

      link.href = '/factory-yard/'
      link.target = '_blank'
      link.rel = 'noopener'
      link.textContent = 'Open standalone map'
      note.append(link)
    }

    note.hidden = false
  })
