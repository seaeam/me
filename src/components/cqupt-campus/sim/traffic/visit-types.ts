import type { Coordinate } from '../../kernel/geo-types'
import type { CampusBuilding } from '../../kernel/model-types'
import type { RoadPose, TrafficPath } from './traffic-types'

export type ClearWalk = (x: number, y: number, radius?: number) => boolean

export type CrossesRoad = (a: Coordinate, b: Coordinate) => boolean

export type Footstep = (pose: RoadPose, moving?: boolean) => boolean

export interface Doorway {
  place: CampusBuilding
  adjoining?: CampusBuilding[]
  edge: number
  pos: number
  door: Coordinate
  n: Coordinate
  u: Coordinate
  outside: Coordinate
  seat: Coordinate
  chairHeading: number
  run: number
  gate: number
  local(side: number, forward: number): Coordinate
}

export interface Visit extends Doorway {
  minimumBase: number
  approach: Coordinate[]
  path: TrafficPath & { approaches?: Coordinate[][] }
  flight: { count: number; going: number; riser: number } | null
  origin?: string
  originEnglish?: string
  destination?: string
  destinationEnglish?: string
}
