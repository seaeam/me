import type { YardLocale } from './i18n'

export interface YardCard {
  kind: string
  title: string
  status?: string
  rows: [label: string, value: string][]
  bar?: { v: number; max: number; label: string } | null
  actions: string[]
  canFollow: boolean
}

export type TagId = 'tagSel' | 'tagHover' | 'tagStop'

export type DisplayChange =
  | [TagId, { x: number; y: number; text?: string | null } | null]
  | ['card', YardCard | null]
  | ['site', number]
  | ['follow' | 'over' | 'night' | 'paused', boolean]
  | ['note' | 'clock' | 'readout' | 'phase', string | null]

export type CommandValue = string | number | Record<string, string>

export type YardCommand = (key: string, value?: CommandValue) => void

export interface Viewport {
  width: number
  height: number
}

export interface YardInput {
  type: string
  buttonTarget: boolean
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
  altKey: boolean
  pointerId?: number
  pointerType?: string
  button?: number
  buttons?: number
  clientX?: number
  clientY?: number
  pageX?: number
  pageY?: number
  deltaX?: number
  deltaY?: number
  deltaMode?: number
  key?: string
  code?: string
  repeat?: boolean
}

export type WorkerRequest =
  | ({
      type: 'init'
      canvas: OffscreenCanvas
      locale: YardLocale
      dpr: number
      colors: Record<string, string>
      reduced: boolean
    } & Viewport)
  | ({ type: 'locale'; locale: YardLocale } & Viewport)
  | ({ type: 'resize' } & Viewport)
  | { type: 'visibility'; visible: boolean }
  | { type: 'command'; key: string; value?: CommandValue }
  | { type: 'input'; event: YardInput }

export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'error'; message: string }
  | { type: 'display'; changes: DisplayChange[] }
