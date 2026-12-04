export const grid = { x: -500, y: -925, step: 25 }

function raster(samples, x0, y0, step) {
  const ny = samples.length - 1,
    nx = samples[0].length - 1

  function at(x, y) {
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

  function* cells() {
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

export function campusTerrain(table, fields) {
  const samples = table
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split(',').map(Number))

  const columns = samples[0].length

  if (
    samples.length < 2 ||
    columns < 2 ||
    samples.some((row) => row.length !== columns || !row.every(Number.isFinite))
  )
    throw new Error('Invalid relief grid')

  const raw = raster(samples, grid.x, grid.y, grid.step)

  const sports = fields.filter(
    (f) => f.courts || f.basins || f.use?.includes('soccer'),
  )

  if (!sports.length)
    return { samples, elevation: raw.at, terrainCells: raw.cells }

  // The tracks, outdoor courts and pool are on separate terraces. Their gaps are
  // narrower than one DEM cell, so refine only the sports district.
  const step = grid.step / 4

  const terraces = sports.map(({ center, box }) => ({
    x0: Math.floor(box.minX / step) * step,
    x1: Math.ceil(box.maxX / step) * step,
    y0: Math.floor(box.minY / step) * step,
    y1: Math.ceil(box.maxY / step) * step,
    height: raw.at(...center),
  }))

  const outer = (value, round) => round(value / grid.step) * grid.step

  const x0 = Math.max(
    grid.x,
    outer(Math.min(...terraces.map((t) => t.x0)) - grid.step, Math.floor),
  )

  const x1 = Math.min(
    grid.x + (columns - 1) * grid.step,
    outer(Math.max(...terraces.map((t) => t.x1)) + grid.step, Math.ceil),
  )

  const y0 = Math.max(
    grid.y,
    outer(Math.min(...terraces.map((t) => t.y0)) - grid.step, Math.floor),
  )

  const y1 = Math.min(
    grid.y + (samples.length - 1) * grid.step,
    outer(Math.max(...terraces.map((t) => t.y1)) + grid.step, Math.ceil),
  )

  if (x0 >= x1 || y0 >= y1)
    return { samples, elevation: raw.at, terrainCells: raw.cells }

  function grade(x, y) {
    let height = raw.at(x, y),
      weights = 1

    for (const t of terraces) {
      const d = Math.hypot(
        Math.max(t.x0 - x, x - t.x1, 0),
        Math.max(t.y0 - y, y - t.y1, 0),
      )

      if (!d) return t.height
      if (d >= grid.step) continue

      const weight = ((grid.step - d) / d) ** 2

      height += weight * t.height
      weights += weight
    }

    return height / weights
  }

  const fine = raster(
    Array.from({ length: 1 + (y1 - y0) / step }, (_, j) =>
      Array.from({ length: 1 + (x1 - x0) / step }, (_, i) =>
        grade(x0 + i * step, y0 + j * step),
      ),
    ),
    x0,
    y0,
    step,
  )

  function elevation(x, y) {
    return x >= x0 && x <= x1 && y >= y0 && y <= y1
      ? fine.at(x, y)
      : raw.at(x, y)
  }

  elevation.stepFor = (box) =>
    box.minX <= x1 && box.maxX >= x0 && box.minY <= y1 && box.maxY >= y0
      ? step
      : grid.step

  function* terrainCells() {
    for (const cell of raw.cells()) {
      const [x, y] = cell[0]

      if (x < x0 || x >= x1 || y < y0 || y >= y1) yield cell
    }

    yield* fine.cells()
  }

  return { samples, elevation, terrainCells }
}
