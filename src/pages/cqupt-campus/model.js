import { campusTerrain } from './terrain'
import { mappedBasketballCourts } from './court'
import { describeUnlabelled } from './landmarks'
import { publishedSections, publishedShuttleLines } from './shuttle-lines'

export { grid } from './terrain'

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

export function makeCampus(
  osm,
  terrain,
  atlas = { features: [], matchedHeights: {} },
) {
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
      place.frame = properties.frame.map(local)
      if (properties.courtCenters)
        place.courts = mappedBasketballCourts(
          place.frame,
          properties.courtCenters.map(local),
        )

      fields.push(place)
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

  describeUnlabelled(buildings, fields)

  const shuttleLines = publishedShuttleLines(local)

  const shuttleSections = publishedSections(local, shuttleLines, roads)

  return {
    buildings,
    fields,
    monuments,
    roads,
    boundary,
    ...campusTerrain(terrain, fields, roads),
    shuttleLines,
    shuttleSections,
  }
}
