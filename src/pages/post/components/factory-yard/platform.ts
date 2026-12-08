import { yardText, type YardLocale } from './i18n'
import type { DisplayChange, YardCommand } from './types'

interface TextureSurface {
  getContext(id: '2d'): {
    measureText(text: string): { width: number }
    clearRect(x: number, y: number, width: number, height: number): void
    fillText(text: string, x: number, y: number): void
  } | null
}

export type ResizeScene = (options?: { preserveZoom?: boolean }) => void

interface PlatformOptions {
  locale: YardLocale
  colors: Record<string, string>
  present?(...change: DisplayChange): void
  stage?: { clientWidth: number; clientHeight: number } | EventTarget | null
  canvas?: HTMLCanvasElement | OffscreenCanvas
  input?: EventTarget
  keys?: EventTarget
  dpr?: number
  reduced?: boolean
  fonts?: FontFaceSet
  textureCanvas?(): TextureSurface
  frame?(callback: FrameRequestCallback): void
  onResize?(callback: ResizeScene): void
}

interface YardPlatform extends PlatformOptions {
  text(value: string, locale?: YardLocale): string
  update(...change: DisplayChange): void
  command?: YardCommand
}

// The simulation receives the same inputs and publishes the same HUD state in
// a worker and in the standalone document. Only the host touches the page.
export let platform: YardPlatform

export function configure(options: PlatformOptions) {
  const previous = new Map<string, unknown>()

  platform = {
    ...options,
    text: (value, locale = platform.locale) => yardText(value, locale),
    update(...change) {
      const [key, value] = change

      const signature =
        typeof value === 'object' ? JSON.stringify(value) : value

      if (previous.has(key) && previous.get(key) === signature) return

      previous.set(key, signature)
      options.present?.(...change)
    },
  }
}
