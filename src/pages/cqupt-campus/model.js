import { outdoorStudentSample } from './campus-population'
import { libraryCourtyard } from './library-courtyard'
import { terrainTerrace } from './terrain-terrace'
import { bounds } from './footprint'
import { campusTerrain } from './terrain'
import { courtAxes, mappedBasketballCourts } from './court'
import { describeUnlabelled } from './landmarks'
import { publishedSections, publishedShuttleLines } from './shuttle-lines'

export { grid } from './terrain'

export { bounds, contains } from './footprint'

// Local tangent plane at the centre of the campus. Both axes and height are metres.
export const campusOrigin = [106.6042, 29.532]

const latitude = (campusOrigin[1] * Math.PI) / 180

const east =
  111412.84 * Math.cos(latitude) -
  93.5 * Math.cos(3 * latitude) +
  0.118 * Math.cos(5 * latitude)

const north =
  111132.92 - 559.82 * Math.cos(2 * latitude) + 1.175 * Math.cos(4 * latitude)

function local([lon, lat]) {
  return [(lon - campusOrigin[0]) * east, (campusOrigin[1] - lat) * north]
}

export function makeCampus(
  osm,
  terrain,
  atlas = { features: [], matchedHeights: {} },
  worldSeed,
) {
  const buildings = []
  const fields = []
  const plazas = []
  const monuments = []
  const roads = []
  const shuttleLinks = []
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
    if (kind === 'shuttle-link') {
      shuttleLinks.push({
        from: properties.from,
        to: properties.to,
        points: geometry.coordinates.map(local),
      })
      continue
    }
    if (kind === 'road') {
      roads.push({ ...properties, id, points: geometry.coordinates.map(local) })
      continue
    }

    const rings = geometry.coordinates.map((ring) => ring.map(local))

    if (kind === 'campus') {
      boundary = rings[0]
      continue
    }

    const box = bounds(rings[0])
    const center = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2]
    const place = { ...properties, id, rings, center, box, worldSeed }

    if (kind === 'plaza') {
      if (properties.grove) {
        place.grove = properties.grove.map(local)
        place.lawns = properties.lawns.map((ring) => ring.map(local))
        place.terraceCenter = local(properties.terraceCenter)
      }

      plazas.push(place)
      continue
    }
    if (kind === 'sport') {
      place.frame = properties.frame.map(local)
      if (properties.standRoof)
        place.standRoof = properties.standRoof.map(local)
      if (properties.poolOutlines)
        place.poolOutlines = properties.poolOutlines.map(({ ring, lanes }) => ({
          ring: ring.map(local),
          lanes,
        }))
      if (properties.events)
        place.events = properties.events.map(({ node, type, coordinates }) => ({
          node,
          type,
          point: local(coordinates),
        }))
      if (properties.tennisCenters)
        place.tennisCenters = properties.tennisCenters.map(local)
      if (properties.courtCenters)
        place.courts = mappedBasketballCourts(
          place.frame,
          properties.courtCenters.map(local),
        )

      if (place.name === '桂花篮球场') {
        const { point } = courtAxes(place.frame)

        place.courts = mappedBasketballCourts(place.frame, [
          point(0.25, 0.51),
          point(0.75, 0.51),
        ])
        place.courtsIllustrated = true
      }

      fields.push(place)
      continue
    }

    const estimate = atlas.matchedHeights[id] ?? properties.estimate
    const tower = id === 'way/1336751002'
    const levels = tower ? 20 : properties.levels
    const storey = properties.storeyEstimate ?? 3.3

    const height =
      properties.height ?? (levels ? levels * storey : (estimate ?? 12))

    buildings.push({
      ...place,
      height,
      levels: levels ?? properties.sportsFloors?.length,
      heightSource: tower
        ? 'documented-minimum'
        : properties.storeyEstimate
          ? 'estimated-storeys'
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

  let relief = campusTerrain(terrain, fields, roads)

  for (const field of fields)
    if (field.use === 'tennis' || field.courtsIllustrated)
      relief = terrainTerrace(relief, field, relief.elevation(...field.center))

  for (const { terraceCenter } of plazas) {
    if (!terraceCenter) continue

    // Level only the platform and its landing. The lawns and the adjoining
    // streets keep their surveyed hillside grades.
    const [x, y] = terraceCenter

    const deck = [
      [-10, -5],
      [7, -5],
      [7, 5],
      [-10, 5],
      [-10, -5],
    ].map(([dx, dy]) => [x + dx, y + dy])

    relief = terrainTerrace(
      relief,
      { rings: [deck], box: bounds(deck) },
      relief.elevation(x, y),
    )
  }

  const courtyard = plazas.find((p) => p.id === 'digital-library-courtyard')
  const library = buildings.find((b) => b.courtyardFront)

  return {
    studentSample: outdoorStudentSample,
    buildings,
    fields,
    monuments,
    plazas,
    roads,
    worldSeed,
    boundary,
    ...(library && courtyard
      ? libraryCourtyard(relief, library, courtyard)
      : relief),
    shuttleLines,
    shuttleLinks,
    shuttleSections,
  }
}
