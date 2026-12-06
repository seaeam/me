import type { TerrainCell } from './model-types'

export function raster(
  samples: number[][],
  x0: number,
  y0: number,
  step: number,
) {
  const ny = samples.length - 1,
    nx = samples[0].length - 1

  function at(x: number, y: number) {
    const col = Math.min(nx, Math.max(0, (x - x0) / step))
    const row = Math.min(ny, Math.max(0, (y - y0) / step))
    const i = Math.min(nx - 1, Math.floor(col))
    const j = Math.min(ny - 1, Math.floor(row))

    const u = col - i,
      v = row - j

    // Interpolate on the same diagonal as the drawn and depth-tested surface.
    const a = samples[j][i],
      c = samples[j + 1][i + 1]

    return u >= v
      ? (1 - u) * a + (u - v) * samples[j][i + 1] + v * c
      : (1 - v) * a + u * c + (v - u) * samples[j + 1][i]
  }

  function* cells(): Generator<TerrainCell> {
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const x = x0 + step * i,
          y = y0 + step * j

        yield [
          [x, y, samples[j][i]],
          [x + step, y, samples[j][i + 1]],
          [x + step, y + step, samples[j + 1][i + 1]],
          [x, y + step, samples[j + 1][i]],
        ]
      }
  }

  return { at, cells }
}
