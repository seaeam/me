import type { BilingualText } from '../data/campus-language'
import type { Coordinate, FeatureOf } from './geo-types'
import type { Bounds } from './footprint'
import type { ShuttleStation } from '../sim/traffic/traffic-types'

interface Footprint {
  id: string
  rings: Coordinate[][]
  center: Coordinate
  box: Bounds
  worldSeed?: string
  description?: BilingualText
}

export interface CampusBuilding extends Footprint, BuildingProperties {
  height: number
  heightSource:
    | 'documented-minimum'
    | 'estimated-storeys'
    | 'mapped'
    | 'published-levels'
    | 'levels'
    | 'satellite'
    | 'illustrated'
}

type BuildingProperties = FeatureOf<'building'>['properties']
type SportProperties = Omit<FeatureOf<'sport'>['properties'], 'events'>
type PlazaProperties = FeatureOf<'plaza'>['properties']

export type CampusPlaza = Footprint & PlazaProperties

export interface CampusField extends Footprint, SportProperties {
  events?: { node: string; type: string; point: Coordinate }[]
  courts?: {
    center: Coordinate
    angle: number
    frame: Coordinate[]
    hoop: Coordinate
  }[]
  courtsIllustrated?: boolean
}

export type CampusMonument = FeatureOf<'monument'>['properties'] & {
  id: string
  center: Coordinate
}

export type CampusRoad = FeatureOf<'road'>['properties'] & {
  id: string
  points: Coordinate[]
}

export interface ShuttleLink {
  from: number
  to: number
  points: Coordinate[]
}

export interface PublishedSection {
  lineNumber: number
  fullLine: ShuttleStation[]
  sharedGate: boolean
  points: Coordinate[]
  stations: ShuttleStation[]
}

export type TerrainVertex = [x: number, y: number, z: number]

export type TerrainCell = [
  TerrainVertex,
  TerrainVertex,
  TerrainVertex,
  TerrainVertex,
]

export type Elevation = ((x: number, y: number) => number) & {
  stepFor?(box: Bounds): number
}

export interface CampusRelief {
  samples: number[][]
  elevation: Elevation
  terrainCells(): Iterable<TerrainCell>
}

export interface CampusModel extends CampusRelief {
  studentSample: number
  worldSeed?: string
  buildings: CampusBuilding[]
  fields: CampusField[]
  monuments: CampusMonument[]
  plazas: CampusPlaza[]
  roads: CampusRoad[]
  boundary: Coordinate[]
  courtyard?: CampusPlaza
  shuttleLines: ShuttleStation[][]
  shuttleLinks: ShuttleLink[]
  shuttleSections: PublishedSection[]
}

// Small traffic-only fixtures can omit the optional services and DEM.
export type TrafficCampus = Pick<
  CampusModel,
  'roads' | 'buildings' | 'fields'
> &
  Partial<
    Pick<
      CampusModel,
      | 'boundary'
      | 'shuttleSections'
      | 'plazas'
      | 'studentSample'
      | 'worldSeed'
      | 'monuments'
      | 'elevation'
    >
  >
