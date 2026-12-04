import { contains, segmentDistance } from './footprint'
import { raster } from './terrain-raster'
import { grid } from './terrain'
import { surveyFoundation } from './foundation-survey'

// From the left of the sign wall towards the adjoining administration wing.
export const doorFraction = 0.625

// The photographed glazed entrance opens onto paving. The coarse hillside DEM
// has a hollow here. Bring the forecourt to the sill and rejoin the hillside
// within the grounds, keeping both bordering streets at their existing grade.
export function libraryCourtyard(relief, place, courtyard) {
  const { elevation: hillside } = relief

  const court = courtyard.rings[0],
    outline = courtyard.box

  const level = surveyFoundation(place, hillside).base - 0.24
  const apron = 8
  const x0 = Math.floor((outline.minX - apron) / grid.step) * grid.step
  const x1 = Math.ceil((outline.maxX + apron) / grid.step) * grid.step
  const y0 = Math.floor((outline.minY - apron) / grid.step) * grid.step
  const y1 = Math.ceil((outline.maxY + apron) / grid.step) * grid.step
  const box = { minX: x0, maxX: x1, minY: y0, maxY: y1 }
  const spacing = Math.min(grid.step / 8, hillside.stepFor?.(box) ?? grid.step)

  const terrace = raster(
    Array.from({ length: 1 + (y1 - y0) / spacing }, (_, j) =>
      Array.from({ length: 1 + (x1 - x0) / spacing }, (_, i) => {
        const x = x0 + i * spacing,
          y = y0 + j * spacing

        const ground = hillside(x, y)

        if (contains([x, y], court)) return level

        const distance = Math.min(
          ...court.slice(1).map((p, k) => segmentDistance(x, y, court[k], p)),
        )

        const blend = Math.max(0, Math.min(1, (apron - distance) / (apron - 2)))

        return ground + (level - ground) * blend * blend * (3 - 2 * blend)
      }),
    ),
    x0,
    y0,
    spacing,
  )

  const inside = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1
  const elevation = (x, y) => (inside(x, y) ? terrace.at(x, y) : hillside(x, y))

  elevation.stepFor = (b) => {
    const existing = hillside.stepFor?.(b) ?? grid.step

    return b.maxX >= x0 && b.minX <= x1 && b.maxY >= y0 && b.minY <= y1
      ? Math.min(existing, spacing)
      : existing
  }

  function* terrainCells() {
    for (const cell of relief.terrainCells())
      if (!inside(cell[0][0], cell[0][1])) yield cell

    yield* terrace.cells()
  }

  return { ...relief, elevation, terrainCells, courtyard }
}
