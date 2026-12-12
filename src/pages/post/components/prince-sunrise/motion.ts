import type { Palette } from './layers'

// Mouse events only set a destination. The compositor eases each depth plane
// from its current position, including when the pointer leaves mid-flight.
export function followPointer(art: HTMLElement) {
  const stage = art.parentElement!
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let visible = true

  function center() {
    art.style.removeProperty('--look-x')
    art.style.removeProperty('--look-y')
  }

  function availability() {
    if (reduced.matches) art.dataset.skipIntro = ''

    art.toggleAttribute('data-paused', document.hidden || !visible)
    if (document.hidden || !visible || reduced.matches) center()
  }

  function move(event: PointerEvent) {
    if (
      event.pointerType !== 'mouse' ||
      reduced.matches ||
      !visible ||
      document.hidden
    )
      return

    const rect = stage.getBoundingClientRect()

    if (!rect.width || !rect.height) return

    const offset = (fraction: number, extent: number) =>
      (Math.max(-1, Math.min(1, 2 * fraction - 1)) * extent).toFixed(2) + 'px'

    art.style.setProperty(
      '--look-x',
      offset((event.clientX - rect.left) / rect.width, -12),
    )
    art.style.setProperty(
      '--look-y',
      offset((event.clientY - rect.top) / rect.height, -6),
    )
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    availability()
  })

  observer.observe(stage)
  stage.addEventListener('pointermove', move, { passive: true })
  stage.addEventListener('pointerleave', center)
  stage.addEventListener('pointercancel', center)
  reduced.addEventListener('change', availability)
  document.addEventListener('visibilitychange', availability)
  availability()

  return () => {
    observer.disconnect()
    stage.removeEventListener('pointermove', move)
    stage.removeEventListener('pointerleave', center)
    stage.removeEventListener('pointercancel', center)
    reduced.removeEventListener('change', availability)
    document.removeEventListener('visibilitychange', availability)
    center()
  }
}

export function observeClouds(
  art: HTMLElement,
  select: (palette: Palette | null) => void,
) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const systemTheme = matchMedia('(prefers-color-scheme: dark)')

  function sync() {
    if (
      reduced.matches ||
      document.hidden ||
      art.hasAttribute('data-paused') ||
      art.hasAttribute('data-cloud-rest')
    ) {
      select(null)

      return
    }

    const dark =
      getComputedStyle(art).getPropertyValue('--night-opacity').trim() === '1'

    select(dark ? 'dark' : 'light')
  }

  const observer = new MutationObserver(sync)

  observer.observe(art, {
    attributes: true,
    attributeFilter: ['data-paused', 'data-cloud-rest'],
  })
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  systemTheme.addEventListener('change', sync)
  reduced.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  sync()

  return () => {
    observer.disconnect()
    systemTheme.removeEventListener('change', sync)
    reduced.removeEventListener('change', sync)
    document.removeEventListener('visibilitychange', sync)
  }
}
