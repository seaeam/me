import type { Bounds } from './footprint'
import type {
  CampusField,
  CampusRoad,
  CampusRelief,
  TerrainCell,
} from './model-types'
import { raster } from './terrain-raster'
import { roadGradePatches } from './road-grades'

export const grid = { x: -500, y: -925, step: 25 }

export function campusTerrain(
  table: string,
  fields: CampusField[],
  roads: CampusRoad[] = [],
): CampusRelief {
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
    (f) =>
      (f.courts && !f.courtsIllustrated) ||
      f.basins ||
      f.use?.includes('soccer'),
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

  const outer = (value: number, round: (v: number) => number) =>
    round(value / grid.step) * grid.step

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

  function grade(x: number, y: number) {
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

  const district = raster(
    Array.from({ length: 1 + (y1 - y0) / step }, (_, j) =>
      Array.from({ length: 1 + (x1 - x0) / step }, (_, i) =>
        grade(x0 + i * step, y0 + j * step),
      ),
    ),
    x0,
    y0,
    step,
  )

  // A coarse terrace cell can span both lanes of a service road. Refine only
  // the affected cells; runners, vehicles, route lines and the depth mesh all
  // sample the same triangles.
  const lanes = roadGradePatches(
    { x0, x1, y0, y1, step },
    sports,
    roads,
    raw.at,
    district.at,
  )

  function elevation(x: number, y: number) {
    if (x < x0 || x > x1 || y < y0 || y > y1) return raw.at(x, y)

    return (lanes.at(x, y) ?? district).at(x, y)
  }

  elevation.stepFor = (box: Bounds) =>
    box.minX <= x1 && box.maxX >= x0 && box.minY <= y1 && box.maxY >= y0
      ? lanes.stepFor(box)
      : grid.step

  function* terrainCells(): Generator<TerrainCell> {
    for (const cell of raw.cells()) {
      const [x, y] = cell[0]

      if (x < x0 || x >= x1 || y < y0 || y >= y1) yield cell
    }

    for (const cell of district.cells()) {
      const patch = lanes.at(cell[0][0], cell[0][1])

      if (patch) yield* patch.cells()
      else yield cell
    }
  }

  return { samples, elevation, terrainCells }
}
