import { onBeforeUnmount } from 'vue'

export function useFigureTransition() {
  let frame: number | undefined

  function stop() {
    if (frame !== undefined) cancelAnimationFrame(frame)

    frame = undefined
  }

  function play(draw: (progress: number) => void) {
    stop()

    if (
      !window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches
    ) {
      draw(1)

      return
    }

    const start = performance.now()

    function tick(now: number) {
      const progress = Math.max(0, Math.min(1, (now - start) / 440))

      draw(1 - (1 - progress) ** 3)
      frame = progress < 1 ? requestAnimationFrame(tick) : undefined
    }

    frame = requestAnimationFrame(tick)
  }

  onBeforeUnmount(stop)

  return { play, stop }
}
