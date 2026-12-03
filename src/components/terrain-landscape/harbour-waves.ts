// 波长、波幅和相速互相独立。远处先滤掉后三层短波，保留长涌浪。
export const harbourWaves = [
  [1, 0.1, 0.4, 0.15, 0.44],
  [0.82, -0.57, 0.68, 0.088, 0.6],
  [-0.35, 0.94, 1.24, 0.05, 0.82],
  [0.96, 0.28, 2.3, 0.022, 1.18],
  [0.2, -0.98, 4.1, 0.01, 1.64],
]

const lightLength = Math.hypot(0.05, 0.24, 1)
const lx = 0.05 / lightLength
const ly = 0.24 / lightLength
const lz = -1 / lightLength

export function reflectedLight(
  gx: number,
  gz: number,
  vx: number,
  vy: number,
  vz: number,
) {
  const invNormal = 1 / Math.sqrt(1 + gx * gx + gz * gz)
  const diffuse = Math.max(0, (ly - lx * gx - lz * gz) * invNormal)
  const invView = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz)
  const halfAngle = (vy - gx * vx - gz * vz) * invNormal * invView

  const bounce =
    2 * diffuse * halfAngle - (lx * vx + ly * vy + lz * vz) * invView

  return Math.max(0, bounce) ** 30
}

// 同一亮度的短线一次描边；连续边沿用上一段的终点，断口显出底下的散点。
export function crestStrokes(size: number) {
  const levels = 20
  const first = new Int32Array(levels)
  const next = new Int32Array(size)

  return {
    start() {
      first.fill(-1)
    },
    edge(i: number, light: number) {
      const level = Math.min(levels - 1, Math.round(light * (levels - 1)))

      if (level < 1) return

      next[i] = first[level]
      first[level] = i
    },
    draw(
      ctx: CanvasRenderingContext2D,
      x: Float64Array,
      y: Float64Array,
      fade: number,
      pixelRatio: number,
    ) {
      ctx.strokeStyle = '#131616'
      ctx.lineWidth = 1 / pixelRatio
      for (let level = 1; level < levels; level++) {
        if (first[level] === -1) continue

        ctx.globalAlpha = (fade * level) / (levels - 1)
        ctx.beginPath()

        let last = -1

        for (let i = first[level]; i !== -1; i = next[i]) {
          if (last !== i + 1) ctx.moveTo(x[i + 1], y[i + 1])

          ctx.lineTo(x[i], y[i])
          last = i
        }

        ctx.stroke()
      }
    },
  }
}
