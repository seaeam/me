import { startEngine } from './engine'
import type { YardLocale } from './i18n'
import { configure, platform } from './platform'
import { bindPanel, palette, present } from './presentation'

export async function startStandalone(
  canvas: HTMLCanvasElement,
  locale: YardLocale = 'en',
) {
  const stage = document.getElementById('stage')!

  configure({
    canvas,
    input: canvas,
    locale,
    stage,
    keys: window,
    colors: palette(),
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    dpr: devicePixelRatio,
    fonts: document.fonts,
    frame: (callback) => requestAnimationFrame(callback),
    textureCanvas: () => document.createElement('canvas'),
    onResize: (callback) => new ResizeObserver(() => callback()).observe(stage),
    present,
  })
  bindPanel((key, value) => platform.command?.(key, value))
  await startEngine()
}
