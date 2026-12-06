// Source coordinates are longitude/latitude. After projection the same pair
// denotes east/south in metres relative to the Nanshan campus.
export type Coordinate = [x: number, y: number]

type Guard<T> = (value: unknown) => value is T
type ValueOf<G> = G extends Guard<infer T> ? T : never

const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const text = (v: unknown): v is string => typeof v === 'string'

const number = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v)

const boolean = (v: unknown): v is boolean => typeof v === 'boolean'

function list<T>(item: Guard<T>, minimum = 0): Guard<T[]> {
  return (v): v is T[] =>
    Array.isArray(v) && v.length >= minimum && v.every(item)
}

function dictionary<T>(item: Guard<T>): Guard<Record<string, T>> {
  return (v): v is Record<string, T> =>
    record(v) && Object.values(v).every(item)
}

const coordinate = (v: unknown): v is Coordinate =>
  Array.isArray(v) && v.length === 2 && number(v[0]) && number(v[1])

const points = list(coordinate)
const ring = list(coordinate, 3)
const polygon = list(ring, 1)
const path = list(coordinate, 2)
const frame = list(coordinate, 4)
const strings = list(text)

type GeoEvent = { node: string; type: string; coordinates: Coordinate }
type PoolOutline = { ring: Coordinate[]; lanes?: number }

const fieldEvent = (v: unknown): v is GeoEvent =>
  record(v) && text(v.node) && text(v.type) && coordinate(v.coordinates)

const pool = (v: unknown): v is PoolOutline =>
  record(v) && ring(v.ring) && (v.lanes === undefined || number(v.lanes))

// These optional source attributes survive the projection. The same schema
// checks their JSON representation and supplies the model's property types.
const metadata = {
  name: text,
  use: text,
  source: text,
  ambiguousName: text,
  department: text,
  levels: number,
  height: number,
  mappedHeight: number,
  estimate: number,
  levelsSource: text,
  levelsReference: text,
  storeyEstimate: number,
  storeyPhoto: text,
  storeyReference: text,
  nameSource: text,
  footprintSource: text,
  mapNameNode: number,
  formerNumber: number,
  formerWay: (v: unknown): v is string | number => text(v) || number(v),
  teachingFacility: text,
  teachingLevel: number,
  computerLabs: strings,
  floorFacilities: dictionary(text),
  floorFacilitiesSource: text,
  floorServices: strings,
  groundFloorUse: (v: unknown): v is 'shop' => v === 'shop',
  groundDiningUnit: text,
  sportsFloors: strings,
  courtyardFront: number,
  entranceSteps: number,
  entrancePhoto: text,
  studentKiosk: boolean,
  roofSources: strings,
  basins: number,
  floodlit: boolean,
  standRoofSource: text,
  standRoof: points,
  poolOutlines: list(pool),
  events: list(fieldEvent),
  tennisCenters: points,
  courtCenters: points,
  grove: points,
  lawns: list(ring),
  terraceCenter: coordinate,
  ways: strings,
}

type MappedMetadata = {
  [K in keyof typeof metadata]?: ValueOf<(typeof metadata)[K]>
}

type Feature<
  K extends string,
  Geo extends string,
  Coords,
  Properties = object,
> = {
  id: string
  type: 'Feature'
  properties: { kind: K } & MappedMetadata & Properties
  geometry: { type: Geo; coordinates: Coords }
}

type Area<K extends string, P = object> = Feature<
  K,
  'Polygon',
  Coordinate[][],
  P
>

export type CampusFeature =
  | Feature<'monument', 'Point', Coordinate>
  | Feature<'road', 'LineString', Coordinate[]>
  | Feature<
      'shuttle-link',
      'LineString',
      Coordinate[],
      { from: number; to: number }
    >
  | Area<'campus'>
  | Area<'building'>
  | Area<'plaza'>
  | Area<'sport', { frame: Coordinate[] }>

export type FeatureKind = CampusFeature['properties']['kind']

export type FeatureOf<K extends FeatureKind> = Extract<
  CampusFeature,
  { properties: { kind: K } }
>

export function hasKind<K extends FeatureKind>(
  feature: CampusFeature,
  kind: K,
): feature is FeatureOf<K> {
  return feature.properties.kind === kind
}

export interface CampusFeatureCollection {
  type: 'FeatureCollection'
  features: CampusFeature[]
  matchedHeights?: Record<string, number>
}

const validHeights = dictionary(number)
const optionalFields = Object.entries(metadata)

function validFeature(v: unknown): v is CampusFeature {
  if (
    !record(v) ||
    v.type !== 'Feature' ||
    !text(v.id) ||
    !record(v.properties) ||
    !record(v.geometry)
  )
    return false

  const p = v.properties
  const { type, coordinates } = v.geometry

  if (
    !optionalFields.every(
      ([key, check]) => p[key] === undefined || check(p[key]),
    )
  )
    return false

  switch (p.kind) {
    case 'monument':
      return type === 'Point' && coordinate(coordinates)
    case 'road':
      return type === 'LineString' && path(coordinates)
    case 'shuttle-link':
      return (
        type === 'LineString' &&
        path(coordinates) &&
        number(p.from) &&
        number(p.to)
      )
    case 'sport':
      return type === 'Polygon' && polygon(coordinates) && frame(p.frame)
    case 'plaza':
    case 'campus':
    case 'building':
      return type === 'Polygon' && polygon(coordinates)
    default:
      return false
  }
}

const features = list(validFeature)

export function parseCampusCollection(value: unknown): CampusFeatureCollection {
  if (
    !record(value) ||
    value.type !== 'FeatureCollection' ||
    !features(value.features)
  )
    throw new Error('Invalid campus GeoJSON')

  const { matchedHeights } = value

  if (matchedHeights !== undefined && !validHeights(matchedHeights))
    throw new Error('Invalid matched building heights')

  return {
    ...value,
    type: value.type,
    features: value.features,
    matchedHeights,
  }
}
