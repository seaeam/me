import { setYardText } from './i18n/document'
import type { DisplayChange, YardCard, YardCommand } from './types'

const byId = (id: string) => document.getElementById(id)!

let nightTimer: ReturnType<typeof setTimeout>

export function palette() {
  const style = getComputedStyle(document.documentElement)

  const tokens = [
    'body',
    'deck',
    'detail',
    'glass',
    'grass',
    'ground',
    'ink',
    'ko',
    'ko-deck',
    'ko-line',
    'line',
    'live',
    'mono',
    'road',
    'sand',
    'sea',
    'snow',
  ]

  return Object.fromEntries(
    tokens.map((name) => [
      '--' + name,
      style.getPropertyValue('--' + name).trim(),
    ]),
  )
}

function showCard(card: YardCard | null) {
  byId('card').hidden = !card
  if (!card) return

  for (const [id, value] of Object.entries({
    cardKind: card.kind,
    cardTitle: card.title,
    cardStatus: card.status,
  }))
    setYardText(byId(id), value)

  const bar = byId('cardBar')

  bar.hidden = !card.bar
  if (card.bar) {
    setYardText(bar.querySelector('span')!, card.bar.label)
    bar.querySelector('i')!.style.width =
      Math.max(0, Math.min(1, card.bar.v / card.bar.max)) * 100 + '%'
  }

  byId('cardRows').replaceChildren(
    ...card.rows.flatMap(([label, value]) => {
      const term = document.createElement('dt'),
        detail = document.createElement('dd')

      setYardText(term, label)
      setYardText(detail, value)

      return [term, detail]
    }),
  )

  const foot = byId('cardFoot')
  const actions = JSON.stringify(card.actions)

  if (foot.dataset.acts !== actions) {
    foot.dataset.acts = actions
    for (const button of foot.querySelectorAll('.act')) button.remove()

    for (const label of card.actions) {
      const button = document.createElement('button')

      button.className = 'act'
      button.dataset.action = label
      setYardText(button, label)
      foot.append(button)
    }
  }

  byId('cardFollow').hidden = !card.canFollow
  foot.hidden = !card.canFollow && !card.actions.length
}

export function present(...[key, value]: DisplayChange) {
  switch (key) {
    case 'card':
      return showCard(value)
    case 'site':
      document
        .querySelectorAll('.sites button')
        .forEach((button, index) =>
          button.setAttribute('aria-current', String(index === value)),
        )

      return
    case 'follow':
      return byId('cardFollow').setAttribute('aria-pressed', String(value))
    case 'over':
      return byId('view').classList.toggle('over', value)
    case 'night':
      document.documentElement.classList.add('turning')
      document.documentElement.classList.toggle('after-dark', value)
      clearTimeout(nightTimer)
      nightTimer = setTimeout(
        () => document.documentElement.classList.remove('turning'),
        1300,
      )

      return
    case 'paused': {
      const button = byId('pause')

      setYardText(button, value ? 'Resume' : 'Pause', 'ariaLabel')
      setYardText(button, value ? 'Resume (Space)' : 'Pause (Space)', 'title')
      button.setAttribute('aria-pressed', String(value))
      button
        .querySelector('path')!
        .setAttribute('d', value ? 'M5 3.5v9l7-4.5z' : 'M5.5 3.5v9M10.5 3.5v9')

      return
    }
    case 'tagSel':
    case 'tagHover':
    case 'tagStop': {
      const tag = byId(key)

      tag.hidden = !value
      if (!value) return

      setYardText(tag, value.text)

      const stage = byId('stage')
      const hw = tag.offsetWidth / 2 + 6

      tag.style.left =
        Math.max(hw, Math.min(stage.clientWidth - hw, value.x)) + 'px'
      tag.style.top =
        Math.max(tag.offsetHeight + 16, Math.min(stage.clientHeight, value.y)) +
        'px'

      if (key === 'tagStop') {
        const label = tag.getBoundingClientRect()
        const panel = byId('card').getBoundingClientRect()

        const covered =
          label.left < panel.right &&
          label.right > panel.left &&
          label.top < panel.bottom &&
          label.bottom > panel.top

        tag.style.visibility = covered ? 'hidden' : ''
      }

      return
    }
    case 'note':
      byId(key).hidden = !value
      if (value) setYardText(byId('noteText'), value)

      return
    default:
      setYardText(byId(key), value)
  }
}

export function bindPanel(send: YardCommand, signal?: AbortSignal) {
  const colors = () => send('palette', palette())
  const root = document.documentElement

  function toggleTheme() {
    const current =
      root.dataset.theme ||
      (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')

    root.dataset.theme = current === 'light' ? 'dark' : 'light'
    try {
      localStorage.setItem('factory-yard-theme', root.dataset.theme)
    } catch {
      /* Private mode. */
    }

    colors()
  }

  // WebKit can keep :focus-visible after a tap focuses the canvas in an iframe.
  document.addEventListener(
    'pointerdown',
    () => root.classList.add('pointer-input'),
    { capture: true, signal },
  )
  document.addEventListener(
    'click',
    (event) => {
      const b =
        event.target instanceof Element && event.target.closest('button')

      if (!b) return
      if (b.id === 'theme') return toggleTheme()
      if (b.hasAttribute('data-view'))
        return send('site', Number(b.dataset.view))
      if (b.classList.contains('act')) return send('action', b.dataset.action)
      if (b.id === 'cardClose') byId('view').focus()
      if (b.id) send(b.id)
    },
    { signal },
  )
  window.addEventListener(
    'keydown',
    (event) => {
      root.classList.remove('pointer-input')
      if (
        event.key.toLowerCase() === 't' &&
        !event.repeat &&
        !(
          event.target instanceof Element &&
          event.target.closest(
            'input, select, textarea, [contenteditable="true"]',
          )
        ) &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault()
        toggleTheme()
      }
    },
    { signal },
  )
  matchMedia('(prefers-color-scheme: light)').addEventListener(
    'change',
    colors,
    { signal },
  )
}
