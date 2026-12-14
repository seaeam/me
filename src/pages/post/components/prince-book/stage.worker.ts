import { paperStock } from './artwork'
import { createStage } from './stage'
import {
  initialBinding,
  requiresProof,
  warmup,
  warmupDelay,
  type Job,
} from './render'
import { journey } from './timing'

let stage: ReturnType<typeof createStage>
const full = requiresProof(navigator.userAgent)
const queue = warmup(full)

function schedule(night: boolean) {
  const t = queue.next()

  if (!t) return

  timer = setTimeout(() => {
    // 完整试绘会同步等待着色器，只有需要试绘才能上传贴图的引擎走这条路径。
    if (full) stage.proofread(t, night)
    else stage.preload(t)

    schedule(night)
  }, warmupDelay)
}

let timer: ReturnType<typeof setTimeout>
let section = -1
let last = 0

function renderSegment(binding: number, t: number) {
  if (t >= 68) return 9

  return [1.5, 3, 4.78, 6.78, 7.84, 9.9, 10.97, Infinity].findIndex(
    (limit) => binding < limit,
  )
}

let stocked = false

const printed = paperStock().then(
  () => {
    stocked = true
  },
  () => {
    self.postMessage('failed')
  },
)

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    if ('canvas' in data) {
      data.canvas.addEventListener('webglcontextlost', () =>
        self.postMessage('failed'),
      )
      stage = createStage(data.canvas)
      stage.resize(data.view)
      stage.paint(initialBinding(0), 0, data.night)
      self.postMessage('ready')
      await printed
      schedule(data.night)

      return
    }
    if ('width' in data) {
      stage.resize(data)

      return
    }

    clearTimeout(timer)
    queue.stop()

    const { t, time, night } = data

    if ((t >= 3.39 && t < 14) || t >= 68) await printed

    const begin = performance.now()

    stage.paint(t, time, night)

    const { binding } = journey(t)

    const id = renderSegment(binding, t)

    const ms = performance.now() - begin

    if (section !== id || (ms > 32 && begin - last > 500)) {
      self.postMessage({ id, ms, ...stage.stats() })
      last = begin
      section = id
    }

    self.postMessage('done')
    if (stocked) stage.preload(binding)
  } catch (error) {
    console.error(error)
    self.postMessage('failed')
  }
}
