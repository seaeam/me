import { onMounted, onUnmounted, ref, watch, type Ref } from 'vue'

function animateKeys(board: HTMLElement, interacting: () => boolean) {
  let idleTimer: number
  let releaseTimer: number
  let lastKey: HTMLElement | undefined

  function release() {
    window.clearTimeout(releaseTimer)
    lastKey?.classList.remove('is-pressed')
  }

  function press(key: HTMLElement) {
    release()
    lastKey = key
    key.classList.add('is-pressed')
    releaseTimer = window.setTimeout(release, 185)
    scheduleIdle()
  }

  function pressRandom() {
    const keys = Array.from(board.querySelectorAll<HTMLElement>('a, button'))

    const choices =
      keys.length > 1 ? keys.filter((key) => key !== lastKey) : keys

    const key = choices[Math.floor(Math.random() * choices.length)]

    if (key) press(key)
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0 || !(event.target instanceof Element)) return

    const key = event.target.closest<HTMLElement>('a, button')

    if (key) press(key)
  }

  function onClick(event: MouseEvent) {
    const key =
      event.target instanceof Element &&
      event.target.closest<HTMLButtonElement>('button.decoration-key')

    if (key && event.detail === 0) press(key)
  }

  function scheduleIdle() {
    window.clearTimeout(idleTimer)
    if (interacting()) return

    idleTimer = window.setTimeout(pressRandom, 2000 + Math.random() * 1000)
  }

  function onKeydown(event: KeyboardEvent) {
    if (
      (event.key === 'Enter' || event.key === ' ') &&
      event.target instanceof HTMLButtonElement &&
      board.contains(event.target)
    )
      return

    if (!event.repeat && Math.random() < 0.5) pressRandom()
  }

  const stopWatching = watch(interacting, scheduleIdle)

  scheduleIdle()
  board.addEventListener('pointerdown', onPointerDown)
  board.addEventListener('pointercancel', release)
  board.addEventListener('click', onClick)
  window.addEventListener('keydown', onKeydown, { passive: true })

  return () => {
    stopWatching()
    board.removeEventListener('pointerdown', onPointerDown)
    board.removeEventListener('pointercancel', release)
    board.removeEventListener('click', onClick)
    window.removeEventListener('keydown', onKeydown)
    window.clearTimeout(idleTimer)
    release()
  }
}

export function useIdleKeys(board: Readonly<Ref<HTMLElement | null>>) {
  const pointerInside = ref(false)
  const focusInside = ref(false)
  const inView = ref(false)
  const pageVisible = ref(false)
  const reduced = ref(false)
  let disconnect: (() => void) | undefined

  onMounted(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')

    const syncMotion = () => {
      reduced.value = motion.matches
    }

    const syncVisibility = () => {
      pageVisible.value = !document.hidden
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView.value = entry.isIntersecting
    })

    syncMotion()
    syncVisibility()
    observer.observe(board.value!)
    motion.addEventListener('change', syncMotion)
    document.addEventListener('visibilitychange', syncVisibility)
    disconnect = () => {
      observer.disconnect()
      motion.removeEventListener('change', syncMotion)
      document.removeEventListener('visibilitychange', syncVisibility)
    }
  })

  watch(
    () =>
      inView.value && pageVisible.value && !reduced.value ? board.value : null,
    (element, _, onCleanup) => {
      if (element) {
        onCleanup(
          animateKeys(element, () => pointerInside.value || focusInside.value),
        )
      }
    },
  )

  onUnmounted(() => disconnect?.())

  return { pointerInside, focusInside }
}
