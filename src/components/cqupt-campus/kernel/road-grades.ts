import type { CampusField, CampusRoad, Elevation } from './model-types'
import type { Bounds } from './footprint'

interface GridArea {
  x0: number
  y0: number
  x1: number
  y1: number
  step: number
}
interface RoadGrade {
  x: number
  y: number
  dx: number
  dy: number
  squared: number
  edge: number
  apron: number
  levels: number[]
}

import { occupies } from './clearance'
import { bounds } from './footprint'
import { raster } from './terrain-raster'

const driving = new Set(['service', 'residential', 'unclassified', 'secondary'])

function* tilesWithin(
  area: GridArea,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
) {
  const { x0, x1, y0, y1, step } = area

  const cols = (x1 - x0) / step,
    rows = (y1 - y0) / step

  const left = Math.max(0, Math.floor((minX - x0) / step)),
    top = Math.max(0, Math.floor((minY - y0) / step))

  const right = Math.min(cols - 1, Math.floor((maxX - x0) / step)),
    bottom = Math.min(rows - 1, Math.floor((maxY - y0) / step))

  for (let j = top; j <= bottom; j++)
    for (let i = left; i <= right; i++) yield j * cols + i
}

function indexRoads(
  roads: CampusRoad[],
  area: GridArea,
  spacing: number,
  elevation: Elevation,
) {
  const tiles = new Map<number, RoadGrade[]>()

  for (const { use, points } of roads) {
    if (!use || !driving.has(use)) continue

    const edge = (use === 'secondary' ? 5.5 : 3.35) + spacing * Math.SQRT2
    const apron = edge + 5

    for (let n = 1; n < points.length; n++) {
      const [x, y] = points[n - 1],
        [bx, by] = points[n]

      const dx = bx - x,
        dy = by - y

      const segment: RoadGrade = {
        x,
        y,
        dx,
        dy,
        squared: dx * dx + dy * dy,
        edge,
        apron,
        levels: [],
      }

      if (!segment.squared) continue

      const keys = [
        ...tilesWithin(
          area,
          Math.min(x, bx) - apron,
          Math.min(y, by) - apron,
          Math.max(x, bx) + apron,
          Math.max(y, by) + apron,
        ),
      ]

      if (!keys.length) continue

      // Follow mapped vertices and carry a grade between DEM samples on
      // long, uninterrupted sections of roadway.
      const spans = Math.ceil(Math.sqrt(segment.squared) / 100)

      segment.levels = Array.from({ length: spans + 1 }, (_, i) =>
        elevation(x + (dx * i) / spans, y + (dy * i) / spans),
      )

      for (const key of keys) {
        if (!tiles.has(key)) tiles.set(key, [])

        tiles.get(key)!.push(segment)
      }
    }
  }

  return tiles
}

function roadLevel(
  x: number,
  y: number,
  sections: RoadGrade[],
  base: number,
  raw: Elevation,
  fade: number,
) {
  const ground = raw(x, y)

  let weight = 0,
    height = 0,
    influence = 0

  for (const s of sections) {
    const u = Math.min(
      1,
      Math.max(0, ((x - s.x) * s.dx + (y - s.y) * s.dy) / s.squared),
    )

    const px = s.x + u * s.dx,
      py = s.y + u * s.dy

    const d = Math.hypot(x - px, y - py)

    if (d >= s.apron) continue

    // Both lanes follow the centreline's longitudinal DEM profile. Overlapping
    // approaches share a continuous grade at a bend or a junction.
    const w = (1 - d / s.apron) ** 2

    const along = u * (s.levels.length - 1)
    const i = Math.min(s.levels.length - 2, Math.floor(along))

    const profile = s.levels[i] + (along - i) * (s.levels[i + 1] - s.levels[i])
    // A junction has one inclined surface across its intersecting approaches.
    // Transfer the lateral DEM gradient near the shared vertex, then ease back
    // to a level cross-section on each straight.
    const toEnd = Math.min(u, 1 - u) * Math.sqrt(s.squared)

    const lateral =
      toEnd < s.apron ? (ground - raw(px, py)) * (1 - toEnd / s.apron) : 0

    height += w * (profile + lateral)
    weight += w
    influence = Math.max(
      influence,
      Math.min(1, (s.apron - d) / (s.apron - s.edge)),
    )
  }

  if (!weight) return base

  // At the district edge the road rejoins the original hillside. A raised
  // playing surface can still be several metres above the road at this point.
  const road = ground + fade * (height / weight - ground)

  return base + influence * (road - base)
}

function sampleTile(
  x: number,
  y: number,
  side: number,
  divisions: number,
  sample: (x: number, y: number, i: number, j: number) => number,
) {
  const spacing = side / divisions

  const heights = Array.from({ length: divisions + 1 }, (_, j) =>
    Array.from({ length: divisions + 1 }, (_, i) =>
      sample(x + i * spacing, y + j * spacing, i, j),
    ),
  )

  return { ...raster(heights, x, y, spacing), spacing }
}

export function roadGradePatches(
  area: GridArea,
  sports: CampusField[],
  roads: CampusRoad[],
  raw: Elevation,
  terrace: Elevation,
) {
  const { x0, x1, y0, y1, step } = area
  // 1.25 m resolves the footway between the road and the lower track.
  const divisions = 5
  const curbDivisions = divisions * 4
  const spacing = step / divisions
  const curbSpacing = step / curbDivisions

  const cols = (x1 - x0) / step,
    rows = (y1 - y0) / step

  const patches = new Map<number, ReturnType<typeof sampleTile>>()

  const platforms = sports.flatMap((field) =>
    field.courts
      ? field.courts.map(({ frame }) => ({
          box: bounds(frame),
          rings: [[...frame, frame[0]]],
        }))
      : [field],
  )

  // The pool deck comes within a metre of the paved shoulder. Resolve this
  // curb locally without subdividing every street around the sports grounds.
  const curbTiles = new Set<number>()

  for (const field of sports.filter((f) => f.poolOutlines)) {
    const { minX, maxX, minY, maxY } = field.box

    for (const key of tilesWithin(
      area,
      minX - step,
      minY - step,
      maxX + step,
      maxY + step,
    ))
      curbTiles.add(key)
  }

  for (const [key, sections] of indexRoads(roads, area, spacing, raw)) {
    const cx = x0 + (key % cols) * step,
      cy = y0 + Math.floor(key / cols) * step

    let changed = false

    function sample(x: number, y: number) {
      const base = terrace(x, y)

      if (
        platforms.some((field) =>
          occupies(
            [x, y],
            field,
            ('poolOutlines' in field && field.poolOutlines
              ? curbSpacing
              : spacing) * Math.SQRT2,
          ),
        )
      )
        return base

      const fade = Math.min(
        1,
        Math.min(x - x0, x1 - x, y - y0, y1 - y) / (step * 4),
      )

      const level = roadLevel(x, y, sections, base, raw, fade)

      if (Math.abs(level - base) > 1e-8) changed = true

      return level
    }

    const coarse = sampleTile(cx, cy, step, divisions, sample)
    let patch = coarse

    if (curbTiles.has(key)) {
      // Match the neighbouring tile’s edge exactly between its sample points.
      const west = !curbTiles.has(key - 1),
        east = !curbTiles.has(key + 1)

      const north = !curbTiles.has(key - cols),
        south = !curbTiles.has(key + cols)

      patch = sampleTile(cx, cy, step, curbDivisions, (x, y, i, j) => {
        if (
          (i === 0 && west) ||
          (i === curbDivisions && east) ||
          (j === 0 && north) ||
          (j === curbDivisions && south)
        )
          return coarse.at(x, y)

        return sample(x, y)
      })
    }
    if (changed) patches.set(key, patch)
  }

  return {
    stepFor(box: Bounds) {
      let smallest = step

      for (const key of tilesWithin(
        area,
        box.minX,
        box.minY,
        box.maxX,
        box.maxY,
      ))
        smallest = Math.min(smallest, patches.get(key)?.spacing ?? step)

      return smallest
    },
    at(x: number, y: number) {
      const i = Math.min(cols - 1, Math.floor((x - x0) / step))
      const j = Math.min(rows - 1, Math.floor((y - y0) / step))

      return patches.get(j * cols + i)
    },
  }
}
