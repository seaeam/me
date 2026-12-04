import { describeUnlabelled } from './landmarks'
import { publishedSections, publishedShuttleLines } from './shuttle-lines'

// Local tangent plane at the centre of the campus. Both axes and height are metres.
const origin = [106.6042, 29.532]
const latitude = (origin[1] * Math.PI) / 180

const east =
  111412.84 * Math.cos(latitude) -
  93.5 * Math.cos(3 * latitude) +
  0.118 * Math.cos(5 * latitude)

const north =
  111132.92 - 559.82 * Math.cos(2 * latitude) + 1.175 * Math.cos(4 * latitude)

function local([lon, lat]) {
  return [(lon - origin[0]) * east, (origin[1] - lat) * north]
}

export const grid = { x: -500, y: -925, step: 25 }

export function bounds(points) {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])

  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}

export function contains([x, y], ring) {
  let inside = false

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i]
    const [bx, by] = ring[j]

    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
      inside = !inside
  }

  return inside
}

function surface(table) {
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

  function elevation(x, y) {
    const col = Math.min(columns - 1, Math.max(0, (x - grid.x) / grid.step))

    const row = Math.min(
      samples.length - 1,
      Math.max(0, (y - grid.y) / grid.step),
    )

    const i = Math.min(columns - 2, Math.floor(col))
    const j = Math.min(samples.length - 2, Math.floor(row))
    const u = col - i
    const v = row - j

    // Use the same triangle as the terrain depth mesh. Feet, wheels and
    // road markings then meet the rendered hillside even on a saddle.
    const a = samples[j][i],
      c = samples[j + 1][i + 1]

    return u >= v
      ? (1 - u) * a + (u - v) * samples[j][i + 1] + v * c
      : (1 - v) * a + u * c + (v - u) * samples[j + 1][i]
  }

  return { samples, elevation }
}

export function makeCampus(
  osm,
  terrain,
  atlas = { features: [], matchedHeights: {} },
) {
  const { elevation, samples } = surface(terrain)
  const buildings = []
  const fields = []
  const monuments = []
  const roads = []
  let boundary

  for (const { id, properties, geometry } of [
    ...osm.features,
    ...atlas.features,
  ]) {
    const { kind } = properties

    if (kind === 'monument') {
      monuments.push({ ...properties, id, center: local(geometry.coordinates) })
      continue
    }
    if (kind === 'road') {
      roads.push({ ...properties, points: geometry.coordinates.map(local) })
      continue
    }

    const rings = geometry.coordinates.map((ring) => ring.map(local))

    if (kind === 'campus') {
      boundary = rings[0]
      continue
    }

    const box = bounds(rings[0])
    const center = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2]
    const place = { ...properties, id, rings, center, box }

    if (kind === 'sport') {
      fields.push({ ...place, frame: properties.frame.map(local) })
      continue
    }

    const estimate = atlas.matchedHeights[id] ?? properties.estimate
    const tower = id === 'way/1336751002'
    const levels = tower ? 19 : properties.levels

    const height =
      properties.height ?? (levels ? levels * 3.3 : (estimate ?? 12))

    buildings.push({
      ...place,
      height,
      levels: levels ?? properties.sportsFloors?.length,
      heightSource: tower
        ? 'documented-minimum'
        : properties.height
          ? 'mapped'
          : properties.levelsSource
            ? 'published-levels'
            : levels
              ? 'levels'
              : estimate
                ? 'satellite'
                : 'illustrated',
    })
  }

  if (!boundary) throw new Error('Missing campus boundary')

  // The terrain grid resolves the hillside but not the graded swimming deck.
  // Level its supporting grid cells at the surveyed terrain's centre height;
  // neighbouring triangles connect the terrace back to the original slope.
  for (const field of fields.filter((f) => f.basins)) {
    const height = elevation(...field.center)
    const { minX, maxX, minY, maxY } = field.box
    const left = Math.max(0, Math.floor((minX - grid.x) / grid.step))

    const right = Math.min(
      samples[0].length - 1,
      Math.ceil((maxX - grid.x) / grid.step),
    )

    const top = Math.max(0, Math.floor((minY - grid.y) / grid.step))

    const bottom = Math.min(
      samples.length - 1,
      Math.ceil((maxY - grid.y) / grid.step),
    )

    for (let j = top; j <= bottom; j++) samples[j].fill(height, left, right + 1)
  }

  describeUnlabelled(buildings, fields)

  const shuttleLines = publishedShuttleLines(local)

  const shuttleSections = publishedSections(local, shuttleLines, roads)

  return {
    buildings,
    fields,
    monuments,
    roads,
    boundary,
    samples,
    elevation,
    shuttleLines,
    shuttleSections,
  }
}
