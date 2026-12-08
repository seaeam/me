import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import biplane from '@/assets/prince/biplane.json'
import { sunbeams } from './atmosphere'
import { cloudSea } from './clouds'
import { airframe, propeller } from './aircraft'
import { paintGlobe } from './globe'
import { paintInhabitants } from './inhabitants'
import {
  flightFrames,
  type Layer,
  type Palette,
  palettes,
  scarfWindow,
} from './layers'
import { meadow } from './meadow'
import { scarfStrip } from './scarf'
import { silkRibbon } from './silk'
import { birds, starfield, sunrise, sunRays } from './sky'

type Canvas = HTMLCanvasElement | OffscreenCanvas
type Brush = (ctx: InkContext, dark: boolean) => void

// Each sheet has its own coordinate system. The world and the sun scale
// uniformly. The ring projects horizontally across the entire viewport.
export function paintSunrise(
  ratio: number,
  canvasFor: (layer: Layer, palette: Palette) => Canvas,
) {
  function surface(
    layer: Layer,
    palette: Palette,
    width: number,
    height: number,
    density: number,
  ) {
    const canvas = canvasFor(layer, palette)

    canvas.width = Math.ceil(width * density)
    canvas.height = Math.ceil(height * density)

    const ctx = canvas.getContext('2d') as InkContext | null

    ctx?.scale(canvas.width / width, canvas.height / height)

    return ctx
  }

  function sheet(
    layer: Layer,
    width: number,
    height: number,
    brush: Brush,
    density = ratio,
  ) {
    for (const palette of palettes) {
      const ctx = surface(layer, palette, width, height, density)

      if (ctx) brush(ctx, palette === 'dark')
    }
  }

  const w = 1280
  const r = 120
  const ribbon = silkRibbon(r, w)

  const ring =
    (front: boolean): Brush =>
    (ctx, dark) => {
      ctx.translate(w * 0.7, r * (front ? 0.32 : 1.2))
      ribbon(ctx, front, dark)
    }

  for (const palette of palettes) {
    const stars = surface('stars', palette, w, 760, 1.25)
    const band = surface('river', palette, w, 760, 1.25)

    if (stars && band) starfield(stars, band, w, 760, palette === 'dark')
  }

  sheet('sun', 420, 420, (ctx, dark) => sunrise(ctx, 210, 210, 42, dark))

  sheet('rays', 420, 420, (ctx, dark) => sunRays(ctx, 42, dark))

  // A single field, from the grazing horizon to the closest bank.
  const worldY = 180
  const reach = worldY + r * 2.38
  const clouds = cloudSea(w, 0, w * 0.724, { x: w * 0.465, y: worldY, r })

  sheet(
    'cloud-sea',
    w,
    reach * 1.25,
    (ctx, dark) => {
      ctx.translate(0, reach * 0.15)
      clouds(ctx, dark)
    },
    1,
  )
  sheet('sunbeams', 560, 225, sunbeams, 1)
  sheet('birds', 82, 38 * flightFrames, (ctx, dark) => {
    for (let frame = 0; frame < flightFrames; frame++)
      birds(ctx, 8, frame * 38 + 22, (frame / flightFrames) * Math.PI * 2, dark)
  })

  const planeHeight = (92 * biplane.height) / biplane.width

  sheet('plane', 92, planeHeight, airframe)
  sheet('propeller', 92, planeHeight, propeller)
  sheet('ring-back', w * 1.22, r * 1.56, ring(false), Math.min(ratio, 1.5))
  sheet('ring-front', w * 1.22, r * 3.54, ring(true), Math.min(ratio, 1.5))
  sheet('world', r * 2.4, r * 2.9, (ctx, dark) => {
    ctx.translate(r * 1.2, r * 1.76)
    paintGlobe(
      ctx,
      r,
      -0.09,
      dark ? '#191c2b' : '#fff',
      dark ? '#e7c48a' : '#b28738',
      dark ? '#bd9f76' : '#79633d',
      dark,
    )

    people(ctx, dark, false)
  })
  sheet(
    'scarf',
    scarfWindow.width,
    scarfWindow.height * scarfWindow.frames,
    (ctx, dark) =>
      scarfStrip(ctx, (ink) => {
        ink.translate(r * 1.2, r * 1.76)
        people(ink, dark, true)
      }),
    Math.ceil(ratio * 2) / 2,
  )

  function people(ctx: InkContext, dark: boolean, scarfOnly: boolean) {
    const width = r * 1.92

    ctx.translate(-width * 0.51, -r * 0.744 - width * 0.432)
    paintInhabitants(ctx, width, dark, scarfOnly)
  }

  for (const palette of palettes) {
    const gardenSurface = (layer: Layer) =>
      surface(layer, palette, 520, 210, ratio)

    const ground = gardenSurface('garden')
    const flowers = gardenSurface('flowers')
    const fox = gardenSurface('fox')
    const ears = gardenSurface('ears')

    if (ground && flowers && fox && ears)
      meadow(ground, flowers, fox, ears, 520, 210, palette === 'dark')
  }
}
