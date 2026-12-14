import { coverSettled } from './timing'

// 沿用两次试绘之间的间隔，给首次滑动和滑动换向留出时间。
export const warmupDelay = 370

export type View = { width: number; height: number; ratio: number }

export type Frame = { t: number; time: number; night: boolean }

export type Job =
  Frame | View | { canvas: OffscreenCanvas; view: View; night: boolean }

export function frameQueue<T>(send: (value: T) => void) {
  let busy = false
  let pending: T | undefined

  function offer(value: T) {
    if (busy) {
      pending = value

      return
    }

    busy = true
    send(value)
  }

  return {
    offer,
    done() {
      busy = false

      const latest = pending

      pending = undefined
      if (latest !== undefined) offer(latest)
    },
  }
}

export function rehearsal(t: number) {
  if (t < coverSettled) return []
  if (t < 4.2) return [0]
  if (t < 6.8) return [0, 1]
  if (t < 10) return [1, 2]

  return [2]
}

export function warmup(full = true) {
  const queue = full ? [5.28, 3.57, 8.51, 11.74] : [coverSettled, 8.51]

  return {
    next: () => queue.shift(),
    stop: () => {
      queue.length = 0
    },
  }
}

// WebKit defers uploading textures even after compileAsync.
export function requiresProof(agent: string) {
  return agent.includes('AppleWebKit/') && !/(?:Chrome|Chromium)\//.test(agent)
}

export function initialBinding(t: number) {
  return Math.max(0.12, t)
}

export function sameView(a: View, b: View) {
  return a.width === b.width && a.height === b.height && a.ratio === b.ratio
}
