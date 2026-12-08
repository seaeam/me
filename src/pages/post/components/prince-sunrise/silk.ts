import type { YardContext as InkContext } from '@/components/terrain-landscape/factory-surface'
import { randomSource } from '@/components/terrain-landscape/scene'
import { palettes } from './layers'

const tau = 2 * Math.PI

// Projected centre, depth and the vector from centre to selvedge. One strip
// turns continuously from face-on to edge-on; it has no extruded sidewalls.
// Screen distances are in asteroid radii. Positive depth passes in front.
const stations = [
  [-0.22, -0.48, -3.5, 0.08, -0.22],
  [2.1, -0.72, -3.0, 0.12, -0.28],
  [3.72, -0.8, -1.9, 0.19, -0.36],
  [4.6, -0.6, -0.8, 0.38, -0.26],
  [4.88, -0.19, 0.1, 0.52, 0.015],
  [4.48, 0.23, 0.9, 0.48, 0.31],
  [2.9, 0.57, 1.65, 0.26, 0.39],
  [1.16, 0.59, 2.35, 0.13, 0.18],
  [-0.48, 0.67, 2.92, -0.27, 0.47],
  [-2.65, 1.31, 3.2, -0.5, 1.13],
  [-4.58, 1.76, 3.48, -0.19, 1.37],
  [-6.65, 1.65, 3.17, 0.31, 1.07],
  [-7.41, 0.5, 0.85, -0.39, 0.18],
  [-6.18, -0.1, -1.7, 0.06, -0.26],
  [-3.75, -0.58, -3.1, 0.015, -0.027],
]

function section(angle: number) {
  const t = ((angle % tau) / tau) * stations.length
  const i = Math.floor(t)
  const u = t - i
  const n = stations.length
  const a = stations[(i + n - 1) % n]
  const b = stations[i]
  const c = stations[(i + 1) % n]
  const d = stations[(i + 2) % n]

  return b.map(
    (v, k) =>
      v +
      0.5 *
        u *
        (c[k] -
          a[k] +
          u *
            (2 * a[k] -
              5 * v +
              4 * c[k] -
              d[k] +
              u * (3 * (v - c[k]) + d[k] - a[k]))),
  )
}

function onSheet(frame: number[], a: number, u: number, spread: number) {
  const [x, y, depth, dx, dy] = frame
  const fold = 4.8 * u + 1.6 * Math.sin(2 * a + u * 0.5)
  const pleat = Math.sin(fold) * 0.13 + Math.sin(2 * fold + a) * 0.032
  const cross = u + pleat

  return {
    x: (x + dx * cross + 0.12 * Math.sin(a * 3 + u * 2) * dy) * spread,
    y: y + dy * cross + Math.abs(dy) * 0.12 * Math.cos(1.7 * fold + a),
    depth,
    sheen: (0.5 + 0.5 * Math.cos(fold + a * 0.8)) ** 3,
  }
}

export function silkPoint(angle: number, across: number, spread: number) {
  const a = angle % tau

  return onSheet(section(a), a, across, spread)
}

export function silkRibbon(r: number, width: number) {
  const random = randomSource(612)
  const spread = width / r / 11.6
  const columns = 300
  const rows = 90

  const mesh = Array.from({ length: columns + 1 }, (_, i) => {
    const a = (i / columns) * tau
    const frame = section(a)

    return Array.from({ length: rows + 1 }, (_, j) => {
      const u = (j / rows) * 2 - 1
      const p = onSheet(frame, a, u, spread)

      return { ...p, x: p.x * r, y: p.y * r }
    })
  })

  const sections = [false, true].map((front) => {
    const gauze = Array.from({ length: 5 }, () => new Path2D())
    const lustre = new Path2D()
    const threads = Array.from({ length: 4 }, () => new Path2D())
    const grains = Array.from({ length: 4 }, () => new Path2D())

    for (let i = 0; i < columns; i++) {
      const column = mesh[i]

      if (column[0].depth > 0 !== front) continue

      for (let j = 0; j < rows; j++) {
        const a = column[j],
          b = mesh[i + 1][j]

        const c = mesh[i + 1][j + 1],
          d = column[j + 1]

        const hem = 1 - Math.abs(((j + 0.5) / rows) * 2 - 1) ** 7
        const glint = Math.min(4, Math.floor((0.16 + a.sheen * 0.83) * hem * 5))
        const strip = gauze[glint]

        strip.moveTo(a.x, a.y)
        strip.lineTo(b.x, b.y)
        strip.lineTo(c.x, c.y)
        strip.lineTo(d.x, d.y)
        strip.closePath()

        if (random() < hem * 0.8) {
          const fibre = threads[Math.min(3, glint)]

          fibre.moveTo(a.x, a.y)
          fibre.lineTo(b.x, b.y)
        }
        if (glint >= 2 && j % 3 === 0 && random() < 0.8) {
          lustre.moveTo(d.x, d.y)
          lustre.lineTo(c.x, c.y)
        }

        // Points follow the warp, with a little space between threads.
        const samples = front ? 3 : 2

        for (let k = 0; k < samples; k++) {
          const t = random(),
            s = random() ** 2

          const x =
            (1 - t) * (a.x + s * (d.x - a.x)) + t * (b.x + s * (c.x - b.x))

          const y =
            (1 - t) * (a.y + s * (d.y - a.y)) + t * (b.y + s * (c.y - b.y))

          if (random() > hem) continue

          const grain = grains[random() < 0.08 ? 3 : Math.min(2, glint)]

          grain.moveTo(x, y)
          grain.lineTo(x + (b.x - a.x) * 0.036, y + (b.y - a.y) * 0.036)
        }
      }
    }

    return { gauze, lustre, threads, grains }
  })

  return (ctx: InkContext, front: boolean, dark: boolean) => {
    const { gauze, lustre, threads, grains } = sections[front ? 1 : 0]

    const silkLight = ctx.createLinearGradient(
      -width * 0.48,
      r,
      width * 0.35,
      -r * 0.7,
    )

    const filamentLight = ctx.createLinearGradient(
      -width * 0.48,
      r,
      width * 0.35,
      -r * 0.7,
    )

    silkLight.addColorStop(0, dark ? '#c9b7de' : '#d3c4d5')
    silkLight.addColorStop(0.4, dark ? '#ffd485' : '#f2c677')
    silkLight.addColorStop(1, dark ? '#ffcf74' : '#ffc553')
    filamentLight.addColorStop(0, dark ? '#decad9' : '#ba9da5')
    filamentLight.addColorStop(0.38, dark ? '#ffdc93' : '#c69b5e')
    filamentLight.addColorStop(0.72, dark ? '#ffe4a3' : '#d3a04a')
    filamentLight.addColorStop(1, dark ? '#fff0b7' : '#e7b35b')
    ctx.save()
    ctx.lineCap = 'round'
    for (let i = 0; i < gauze.length; i++) {
      ctx.fillStyle = silkLight
      ctx.globalAlpha = (0.018 + i * 0.022) * (front ? 1 : 0.72)
      ctx.fill(gauze[i])
    }

    for (let i = 0; i < threads.length; i++) {
      ctx.strokeStyle = filamentLight
      ctx.globalAlpha = 0.06 + i * 0.031
      ctx.lineWidth = front ? 0.57 : 0.42
      ctx.stroke(threads[i])
      ctx.strokeStyle = filamentLight
      ctx.globalAlpha = (front ? 0.24 : 0.16) + i * 0.045
      ctx.lineWidth = (front ? 0.68 : 0.49) + i * 0.18
      ctx.stroke(grains[i])
    }

    ctx.globalAlpha = front ? 0.44 : 0.33
    ctx.strokeStyle = dark ? '#fff0b7' : '#fff5d1'
    ctx.lineWidth = front ? 1.05 : 0.73
    ctx.stroke(lustre)
    ctx.restore()
  }
}

// The ribbon geometry is fixed. These textures were drawn with silkRibbon
// at the original 1.5x density for both palettes and both depth planes.
export function loadRingTextures(signal?: AbortSignal) {
  return Promise.all(
    (['ring-back', 'ring-front'] as const).flatMap((layer) =>
      palettes.map(async (palette) => {
        const url = new URL(
          `../../../../assets/prince/${layer}-${palette}.webp`,
          import.meta.url,
        )

        try {
          const response = await fetch(url, { signal })

          if (!response.ok) throw new Error('Ring texture unavailable')

          const bitmap = await createImageBitmap(await response.blob())

          return { layer, palette, bitmap }
        } catch {
          return { layer, palette, bitmap: undefined }
        }
      }),
    ),
  )
}
