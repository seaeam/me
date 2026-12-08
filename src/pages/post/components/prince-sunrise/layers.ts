// Back-to-front order; details inherit their subject's placement and parallax.
export const groups = [
  ['stars', 'river'],
  ['sun', 'rays'],
  ['cloud-sea'],
  ['sunbeams'],
  ['birds'],
  ['plane', 'propeller'],
  ['ring-back'],
  ['world', 'scarf'],
  ['ring-front'],
  ['garden', 'flowers', 'fox', 'ears'],
] as const

export type Layer = (typeof groups)[number][number]

export const palettes = ['light', 'dark'] as const

export type Palette = (typeof palettes)[number]

export type PaintStage = 'sky' | 'landscape' | 'rings'

export type SceneLayer = Layer | 'cloud-wind'

export type SunriseJob = {
  ratio: number
  sheets: { layer: SceneLayer; palette: Palette; canvas: OffscreenCanvas }[]
}

export type SunriseUpdate =
  PaintStage | 'failed' | { palette: Palette; wind: boolean }

// Coordinates within the 288 × 348 world sheet; the loose hem needs headroom.
export const scarfWindow = {
  x: 93,
  y: 52,
  width: 64,
  height: 48,
  frames: 48,
} as const

export const flightFrames = 32
