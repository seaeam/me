import {
  factorySheet,
  type YardContext as InkContext,
} from '@/components/terrain-landscape/factory-surface'
import { createNoise2D } from 'simplex-noise'
import { randomSource } from '@/components/terrain-landscape/scene'

// Geometry and light are sampled once. Only the ink differs between palettes.
function paletteSheets(w: number, h: number) {
  function make() {
    const sheet = factorySheet(w, h)
    const ctx = sheet.getContext('2d')!

    return { sheet, ctx, image: ctx.createImageData(w, h) }
  }

  const day = make(),
    night = make()

  return {
    day,
    night,
    finish() {
      for (const { ctx, image } of [day, night]) ctx.putImageData(image, 0, 0)

      return { day: day.sheet, night: night.sheet }
    },
  }
}

// Composite sunlit ellipsoids in depth order into a small density field.
// It supplies the light and silhouette for both the wash and the stipple.
export function cloudSea(
  width: number,
  horizon: number,
  sunX: number,
  globe: { x: number; y: number; r: number },
) {
  const random = randomSource(4317)
  const noise = createNoise2D(random)
  const scale = Math.min(0.9, 900 / width)
  const w = Math.ceil(width * scale)
  const reach = globe.y + globe.r * 2.38 - horizon
  const band = reach * 1.25
  const start = horizon - band * 0.12
  const h = Math.ceil(band * scale)

  const density = new Float32Array(w * h)
  const light = new Float32Array(w * h)

  const unit = Math.min(globe.r * scale * 1.52, w * 0.36)
  const sun = (sunX / width) * w

  // Small distant banks converge at the horizon. At the asteroid a broken
  // shelf drifts across its lower limb. A few wisps pass the near ribbon.
  for (let row = 0; row < 25; row++) {
    const depth = (row + 0.55) / 25
    const floor = horizon + reach * depth ** 1.98
    const radius = unit * (0.018 + depth ** 2 * 0.55)
    const step = radius * 1.62

    for (let x = -step; x < w + step; x += step) {
      const bx = x + random() * step
      const drift = noise((bx / unit) * 1.8, depth * 8)
      const banks = noise((bx / w) * 4.1, depth * 2.3) * (0.008 + 0.11 * depth)
      const y = (floor - start) * scale + h * banks + drift * radius * 0.88
      const strength = 0.53 + 0.39 * noise((bx / unit) * 1.1, depth * 5)
      const group = radius * (0.57 + random() * 0.85)

      for (let k = 0; k < 10; k++) {
        const cx = bx + (random() - 0.5) * group * 3.2
        const cy = y + (random() - 0.5) * group * 0.75
        const rx = group * (0.34 + random() * 0.92)
        const ry = rx * (0.26 + depth * 0.24 + random() * 0.2)
        const dir = Math.tanh((sun - cx) / (w * 0.26))

        for (
          let iy = Math.max(0, Math.floor(cy - ry));
          iy < Math.min(h, cy + ry);
          iy++
        ) {
          const ny = (iy - cy) / ry

          for (
            let ix = Math.max(0, Math.floor(cx - rx));
            ix < Math.min(w, cx + rx);
            ix++
          ) {
            const nx = (ix - cx) / rx
            const core = 1 - nx * nx - ny * ny

            if (core <= 0) continue

            const mix = Math.min(0.94, Math.sqrt(core) * 1.66) * strength
            const i = iy * w + ix

            const facing =
              0.53 + 0.31 * nx * dir - ny * 0.59 + 0.08 * Math.sqrt(core)

            density[i] += (1 - density[i]) * mix
            light[i] += (facing - light[i]) * mix
          }
        }
      }
    }
  }

  // Skylight scattered between billows comes from the same cloud volume.
  // Pool optical density at a coarser scale so clear sky remains transparent.
  const bin = Math.max(8, Math.round(unit * 0.24))
  const veil = paletteSheets(Math.ceil(w / bin), Math.ceil(h / bin))
  const { width: cols, height: rows } = veil.day.sheet

  for (let y = 1; y < rows - 1; y++) {
    for (let x = 0; x < cols; x++) {
      let mass = 0,
        samples = 0

      for (let iy = y * bin; iy < Math.min(h, (y + 1) * bin); iy += 2) {
        for (let ix = x * bin; ix < Math.min(w, (x + 1) * bin); ix += 2) {
          const p = iy * w + ix

          mass += density[p]
          samples++
        }
      }

      const t = y / rows
      const gold = Math.exp(-(((x * bin - sun) / w) ** 2) * 13)
      const i = (y * cols + x) * 4

      const day = veil.day.image.data,
        night = veil.night.image.data

      const alpha =
        255 * Math.sqrt(mass / samples) * Math.min(1, t * 5.6, (1 - t) * 3.2)

      day[i] = 186 + 46 * gold
      day[i + 1] = 205 + 19 * gold
      day[i + 2] = 231 - 22 * gold
      day[i + 3] = alpha * 0.29
      night[i] = 109 + 62 * gold
      night[i + 1] = 128 + 37 * gold
      night[i + 2] = 162 + 2 * gold
      night[i + 3] = alpha * 0.76
    }
  }

  const air = veil.finish()

  const plates = paletteSheets(w, h)

  const day = plates.day.image.data,
    night = plates.night.image.data

  const stipple = [new Path2D(), new Path2D(), new Path2D()]
  const sunlitRims = new Path2D()

  for (let y = 0; y < h; y++) {
    const depth = y / h
    // At grazing incidence the crests catch the sun. Their lit corridor
    // fans out towards the viewer while the cloud troughs stay blue.
    const spread = w * (0.037 + depth * 0.28)
    const lightX = sun - w * depth * 0.16

    for (let x = 0; x < w; x++) {
      const texture =
        noise(x * 0.11, y * 0.19) + 0.42 * noise(x * 0.29, y * 0.39)

      const iy = Math.max(
        0,
        Math.min(h - 1, Math.round(y + texture * (0.7 + (2.2 * y) / h))),
      )

      const p = iy * w + x

      if (density[p] < 0.04) continue

      const glow = Math.exp(-((x - sun) ** 2) / (w * w * 0.032))

      const dx = (x / scale - globe.x) / globe.r,
        dy = (start + y / scale - globe.y) / globe.r

      const shadow = Math.exp(
        -((dx + 0.75 * dy + 0.2) ** 2) / 1.75 - (dy - 0.78) ** 2 / 0.18,
      )

      const value = Math.min(
        1,
        Math.max(0, light[p] / density[p] + 0.065 * texture - 0.3 * shadow),
      )

      const edge = Math.max(
        0,
        Math.min(1, (0.95 + 0.14 * noise((x / w) * 4.8, 1.1) - y / h) * 4.1),
      )

      const turbulence = noise((x / unit) * 1.72, (y / unit) * 3.5)

      const filaments = Math.max(
        0,
        Math.min(1, (0.7 + turbulence + 0.18 * texture) * 1.45),
      )

      const cleft =
        1 - 0.6 * Math.exp(-((dx - 0.55) ** 2) / 0.63 - (dy - 0.55) ** 2 / 0.72)

      const strength = density[p] * edge * (0.64 + 0.27 * filaments) * cleft

      const i = (y * w + x) * 4
      const warm = Math.min(1, value ** 1.8 + 0.12 * glow)

      const beam = Math.exp(-(((x - lightX) / spread) ** 2))
      const crest = Math.max(0, (value - 0.48) * 1.9)
      const dawn = beam * crest * (1 - depth) * (0.72 + 0.28 * filaments)

      day[i] = 159 + 92 * warm + 36 * dawn
      day[i + 1] = 177 + 62 * warm - 6 * dawn
      day[i + 2] = 216 - 13 * warm - 55 * dawn
      night[i] = 106 + 141 * warm + 57 * dawn
      night[i + 1] = 122 + 111 * warm + 15 * dawn
      night[i + 2] = 167 + 33 * warm - 45 * dawn
      day[i + 3] = night[i + 3] = Math.round(255 * Math.min(1, strength) * 0.75)
      if (random() > strength * (0.28 + 0.37 * (1 - value))) continue

      const path = stipple[value < 0.55 ? 0 : value < 0.8 ? 1 : 2]

      const px = (x + random()) / scale,
        py = start + (y + random()) / scale

      if (dawn > 0.35 && (x + 5 * y) % 7 === 0) {
        const span = (0.7 + 4.2 * depth) * dawn

        sunlitRims.moveTo(px - span, py + 0.25)
        sunlitRims.quadraticCurveTo(px, py - 0.55, px + span, py)
      }

      path.moveTo(px, py)
      path.lineTo(
        px + (0.4 + random() * 1.1) * (0.4 + y / h),
        py + texture * 0.28,
      )
    }
  }

  const colors = plates.finish()

  return (ctx: InkContext, dark: boolean) => {
    const palette = dark ? 'night' : 'day'

    ctx.drawImage(air[palette], 0, start, width, band)

    ctx.drawImage(colors[palette], 0, start, width, band)
    ctx.save()
    ctx.lineCap = 'round'
    stipple.forEach((path, i) => {
      ctx.lineWidth = i === 2 ? 0.83 : 0.63
      ctx.strokeStyle = (
        dark
          ? ['#a5c0e0', '#e6bda9', '#fff1b7']
          : ['#899eb4', '#cfaa87', '#fff7d9']
      )[i]
      ctx.globalAlpha = dark ? 0.22 : 0.32
      ctx.stroke(path)
    })
    ctx.strokeStyle = dark ? '#ffe8b0' : '#fff5d8'
    ctx.lineWidth = 0.84
    ctx.globalAlpha = dark ? 0.8 : 0.92
    ctx.stroke(sunlitRims)
    ctx.restore()
  }
}
