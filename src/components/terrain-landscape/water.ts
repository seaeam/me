import { crestStrokes, harbourWaves, reflectedLight } from './harbour-waves'
import { coastNoise, harbourLineAt } from './coast'
import { smooth } from './height'
import { randomSource, type Terrain } from './scene'

export function waterCamera(
  focal: number,
  time: number,
  panX: number,
  panY: number,
  arrival: number,
  scene: Terrain['scene'] = 'tidal',
) {
  return {
    travel: 40 * (1 - arrival),
    eye: 0.62 + 1.08 * arrival - panY * 0.22 + Math.sin(time * 0.23) * 0.035,
    side: -panX * 0.55,
    pitch: focal * (0.044 * (arrival - 1) - panY * 0.01),
    heading: (scene === 'harbour' ? panX : -panX) * focal * 0.016,
    speed: 4 * arrival * (1 - arrival),
  }
}

const tidalWaves = [
  [1, 0.1, 0.26, 0.27, 0.52],
  [0.82, -0.57, 0.45, 0.155, 0.7],
  [-0.35, 0.94, 0.86, 0.082, 0.96],
  [0.96, 0.28, 1.62, 0.034, 1.38],
  [0.2, -0.98, 2.95, 0.015, 1.92],
]

export function waterSurface({
  width,
  height,
  focal,
  horizon,
  scene,
  pixelRatio,
}: Terrain) {
  const blue = scene === 'tidal'

  const waves = (blue ? tidalWaves : harbourWaves).map(
    ([x, z, frequency, amp, speed]) => {
      const k = frequency / Math.hypot(x, z)

      return { kx: x * k, kz: z * k, amp, speed }
    },
  )

  let seed = 991

  const random = blue
    ? randomSource(991)
    : () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) & 0x7fffffff

        return seed / 0x7fffffff
      }

  // 文章页头比参考画幅矮，保持全景的水平取景和纵深采样，再投影到实际高度。
  const frameHeight = blue
    ? height
    : Math.max(height, Math.min(600, width * 0.48))

  const lensX = (focal * frameHeight) / height
  const spacing = blue ? 4.6 : width < 640 ? 4.4 : 3.4

  const columns = Math.max(
    60,
    Math.min(blue ? 300 : 340, Math.round(width / spacing)),
  )

  const rows = Math.max(
    55,
    Math.min(blue ? 150 : 175, Math.round(frameHeight / (spacing * 1.3))),
  )

  const size = rows * columns
  const x = new Float32Array(size)
  const depth = new Float32Array(size)
  const variation = new Float32Array(size)
  const links = new Uint8Array(size)
  const strokes = blue ? undefined : crestStrokes(size)
  const screenX = new Float64Array(blue ? 0 : size)
  const screenY = new Float64Array(blue ? 0 : size)
  const fog = new Float32Array(size)
  // 波向和粒子的位置固定。预存空间相位后，每帧只合成五个随时间变化的波。
  const sin = new Float32Array(size * 5)
  const cos = new Float32Array(size * 5)

  for (let i = 0; i < size; i++) {
    const row = Math.floor(i / columns)
    const d = 3.2 * (95 / 3.2) ** (row / (rows - 1))

    x[i] =
      (((((i % columns) + (random() - 0.5) * 0.9) / (columns - 1) - 0.5) *
        d *
        width) /
        lensX) *
      (blue ? 1.19 : 1.2084)
    depth[i] = d * (1 + (random() - 0.5) * (blue ? 0.014 : -0.014))
    fog[i] = Math.exp(-depth[i] * (blue ? 0.013 : 0.0145))

    const grain = random()

    variation[i] = blue ? grain : 0.75 + 0.45 * ((grain * 53) % 1)
    links[i] = Number(
      blue
        ? row % 3 === 0 &&
            coastNoise(x[i] * 0.085 + 11.3, -depth[i] * 0.085 + 5.7) < 0.32
        : row % 2 === 0 &&
            (i + 1) % columns !== 0 &&
            harbourLineAt(x[i], depth[i]),
    )
    for (let w = 0; w < waves.length; w++) {
      const { kx, kz, amp } = waves[w]
      const phase = x[i] * kx - depth[i] * kz
      const a = w < 2 ? amp : amp * (1 - smooth(14, 62, d))

      sin[i * 5 + w] = Math.sin(phase) * a
      cos[i * 5 + w] = Math.cos(phase) * a
    }
  }

  const sinT = new Float64Array(waves.length)
  const cosT = new Float64Array(waves.length)

  return (
    ctx: CanvasRenderingContext2D,
    time: number,
    view: ReturnType<typeof waterCamera>,
    arrival: number,
  ) => {
    waves.forEach(({ speed, kz }, w) => {
      const phase = time * speed + view.travel * kz

      sinT[w] = Math.sin(phase)
      cosT[w] = Math.cos(phase)
    })

    const entrance = arrival === 1 ? 1 : smooth(0.26, 1, time)
    const ink = blue ? '#1d6ab6' : '#434849'

    ctx.fillStyle = ink
    ctx.strokeStyle = blue ? '#108bb2' : '#71828a'
    ctx.lineWidth = 0.66

    let lastX = 0
    let lastY = 0
    let lastLink = false
    let lastLight = 0

    strokes?.start()

    for (let i = 0; i < size; i++) {
      const d = depth[i]
      const scale = focal / d

      const px =
        width / 2 +
        (x[i] - view.side) * (lensX / d) +
        (view.heading * lensX) / focal

      if (px < -3 || px > width + 3 || (blue && i % columns === 0)) {
        lastLink = false
        continue
      }

      let swell = 0
      let slope = 0
      let crossSlope = 0

      for (let w = 0; w < waves.length; w++) {
        const k = i * 5 + w

        swell += sin[k] * cosT[w] + cos[k] * sinT[w]

        const gradient = cos[k] * cosT[w] - sin[k] * sinT[w]

        slope += waves[w].kz * gradient
        if (!blue) crossSlope += waves[w].kx * gradient
      }

      const py = horizon + view.pitch + (view.eye - swell) * scale

      if (py > height + 2) {
        lastLink = false
        continue
      }

      const crest = smooth(0.03, 0.26, swell)

      if (strokes) {
        const specular = reflectedLight(
          crossSlope,
          slope,
          view.side - x[i],
          view.eye - swell,
          d,
        )

        const facing = Math.max(0, 0.24 + slope - 0.05 * crossSlope)
        const twinkle = variation[i]
        const base = 0.045 + 0.34 * facing * facing + 0.5 * crest
        const light = (base + 0.45 * specular) * fog[i] * twinkle
        const pointLight = (base + 1.05 * specular) * fog[i] * twinkle
        const dot = Math.max(1 / pixelRatio, 0.58 * (0.62 + 0.45 * crest))

        ctx.globalAlpha = entrance * Math.min(1, pointLight * pointLight * 2.4)
        ctx.fillRect(px - dot / 2, py - dot / 2, dot, dot)
        screenX[i] = px
        screenY[i] = py
        if (lastLink) {
          const intensity = (lastLight + light) * 0.5

          strokes.edge(i - 1, Math.min(1, intensity * intensity * 5.8))
        }

        lastLight = light
        lastLink = !!links[i]
        continue
      }

      const sheen = 0.16 + 0.45 * crest + Math.max(0, slope + 0.08) * 1.35

      const alpha = entrance * fog[i] * sheen * (0.72 + 0.45 * variation[i])

      const dot = 0.5 + 0.45 * crest + 0.15 * variation[i]

      ctx.globalAlpha = Math.min(1, alpha)

      const sparkle = crest > 0.85 && variation[i] > 0.87 && slope > 0

      ctx.fillStyle = sparkle ? '#65d2ee' : ink
      ctx.fillRect(px, py, dot, dot)
      if (links[i] && lastLink) {
        ctx.beginPath()
        ctx.moveTo(lastX, lastY)
        ctx.lineTo(px, py)
        ctx.stroke()
      }

      lastLink = !!links[i]
      lastX = px
      lastY = py
    }

    const settle =
      arrival === 1
        ? 1
        : 1 - (1 - Math.min(1, Math.max(0, (time - 0.45) / 1.5))) ** 3

    strokes?.draw(ctx, screenX, screenY, entrance * settle, pixelRatio)

    ctx.globalAlpha = 1
  }
}
