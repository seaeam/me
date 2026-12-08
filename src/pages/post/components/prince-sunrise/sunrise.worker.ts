import { animateClouds } from './cloud-wind'
import type { Palette, SceneLayer, SunriseJob } from './layers'
import { paintSunrise } from './paint'

let wind: ReturnType<typeof animateClouds> | undefined

self.onmessage = async ({
  data,
}: MessageEvent<SunriseJob | { palette: Palette | null }>) => {
  if ('palette' in data) {
    wind?.select(data.palette)

    return
  }

  const { ratio, sheets } = data

  const canvasFor = (layer: SceneLayer, palette: Palette) =>
    sheets.find((sheet) => sheet.layer === layer && sheet.palette === palette)!
      .canvas

  wind = animateClouds(canvasFor, (palette, wind) =>
    self.postMessage({ palette, wind }),
  )

  try {
    await paintSunrise(ratio, canvasFor, (stage) => self.postMessage(stage))
  } catch {
    self.postMessage('failed')
  }
}
