import type {
  CampusFeatureCollection,
  Coordinate,
  FeatureOf,
} from './geo-types'
import { hasKind } from './geo-types'
import type {
  CampusBuilding,
  CampusField,
  CampusModel,
  CampusMonument,
  CampusPlaza,
  CampusRoad,
  ShuttleLink,
} from './model-types'
import { outdoorStudentSample } from '../data/campus-population'
import { libraryCourtyard } from './library-courtyard'
import { terrainTerrace } from './terrain-terrace'
import { bounds } from './footprint'
import { campusTerrain } from './terrain'
import { courtAxes, mappedBasketballCourts } from '../world/sports/court'
import { describeUnlabelled } from '../data/landmarks'
import {
  publishedSections,
  publishedShuttleLines,
} from '../sim/traffic/shuttle-lines'

export { grid } from './terrain'

export { bounds, contains } from './footprint'

// Local tangent plane at the centre of the campus. Both axes and height are metres.
export const campusOrigin: Coordinate = [106.6042, 29.532]

const latitude = (campusOrigin[1] * Math.PI) / 180

const east =
  111412.84 * Math.cos(latitude) -
  93.5 * Math.cos(3 * latitude) +
  0.118 * Math.cos(5 * latitude)

const north =
  111132.92 - 559.82 * Math.cos(2 * latitude) + 1.175 * Math.cos(4 * latitude)

function local([lon, lat]: Coordinate): Coordinate {
  return [(lon - campusOrigin[0]) * east, (campusOrigin[1] - lat) * north]
}

function projectedFootprint(
  rings: Coordinate[][],
  id: string,
  worldSeed?: string,
) {
  const box = bounds(rings[0])

  const center: Coordinate = [
    (box.minX + box.maxX) / 2,
    (box.minY + box.maxY) / 2,
  ]

  return { rings, box, center, id, worldSeed }
}

function sportField(
  feature: FeatureOf<'sport'>,
  rings: Coordinate[][],
  worldSeed?: string,
): CampusField {
  const { events, frame, ...properties } = feature.properties

  const place: CampusField = {
    ...properties,
    ...projectedFootprint(rings, feature.id, worldSeed),
    frame: frame.map(local),
  }

  if (events)
    place.events = events.map(({ node, type, coordinates }) => ({
      node,
      type,
      point: local(coordinates),
    }))
  if (properties.standRoof) place.standRoof = properties.standRoof.map(local)
  if (properties.poolOutlines)
    place.poolOutlines = properties.poolOutlines.map(({ ring, lanes }) => ({
      ring: ring.map(local),
      lanes,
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

  return place
}

export function makeCampus(
  osm: CampusFeatureCollection,
  terrain: string,
  atlas: CampusFeatureCollection = { type: 'FeatureCollection', features: [] },
  worldSeed?: string,
): CampusModel {
  const buildings: CampusBuilding[] = []
  const fields: CampusField[] = []
  const plazas: CampusPlaza[] = []
  const monuments: CampusMonument[] = []
  const roads: CampusRoad[] = []
  const shuttleLinks: ShuttleLink[] = []
  let boundary: Coordinate[] | undefined

  for (const feature of [...osm.features, ...atlas.features]) {
    const { id } = feature

    if (hasKind(feature, 'monument')) {
      monuments.push({
        ...feature.properties,
        id,
        center: local(feature.geometry.coordinates),
      })
      continue
    }

    if (hasKind(feature, 'shuttle-link')) {
      const { from, to } = feature.properties

      shuttleLinks.push({
        from,
        to,
        points: feature.geometry.coordinates.map(local),
      })
      continue
    }
    if (hasKind(feature, 'road')) {
      roads.push({
        ...feature.properties,
        id,
        points: feature.geometry.coordinates.map(local),
      })
      continue
    }

    const rings = feature.geometry.coordinates.map((ring) => ring.map(local))

    if (hasKind(feature, 'campus')) {
      boundary = rings[0]
      continue
    }
    if (hasKind(feature, 'sport')) {
      fields.push(sportField(feature, rings, worldSeed))
      continue
    }

    const footprint = projectedFootprint(rings, id, worldSeed)

    if (hasKind(feature, 'plaza')) {
      const p = feature.properties
      const place: CampusPlaza = { ...p, ...footprint }

      if (p.grove) place.grove = p.grove.map(local)
      if (p.lawns) place.lawns = p.lawns.map((ring) => ring.map(local))
      if (p.terraceCenter) place.terraceCenter = local(p.terraceCenter)

      plazas.push(place)
      continue
    }

    const properties = feature.properties
    const place = { ...properties, ...footprint }
    const estimate = atlas.matchedHeights?.[id] ?? properties.estimate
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
    ].map(([dx, dy]): Coordinate => [x + dx, y + dy])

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
