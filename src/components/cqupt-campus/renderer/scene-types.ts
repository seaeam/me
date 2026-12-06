import type { Box3, Group } from 'three'
import type { Bounds } from '../kernel/footprint'
import type { Coordinate } from '../kernel/geo-types'
import type {
  CampusBuilding,
  CampusField,
  CampusMonument,
  CampusPlaza,
} from '../kernel/model-types'
import type { plateBoundary } from '../kernel/plate-boundary'
import type { makeProjection } from '../kernel/projection'
import type { LimbUpdate } from '../models/actor-rig'
import type { vehicleLights } from '../models/vehicle-lights'
import type { campusDay } from '../sim/simulation'
import type { CampusActor, CampusPose } from '../sim/traffic/actor-types'
import type { TrafficPath } from '../sim/traffic/traffic-types'
import type { Building } from '../world/buildings/architecture'
import type { SectionOccupant } from '../world/buildings/section-occupant'
import type { actorDetail } from './actor-detail'
import type { createWorld } from './solid-world'

export type CampusWorld = ReturnType<typeof createWorld>

export type Projection = ReturnType<typeof makeProjection>

export type SceneDay = ReturnType<typeof campusDay>

export type Boundary = ReturnType<typeof plateBoundary>

export type SceneRoute = TrafficPath & { heightAt?(distance: number): number }

export type ScenePose = Omit<CampusPose, 'route'> & {
  route?: SceneRoute | null
  floor?: number
  score?: string | number
}

export type StaticPlace = (
  CampusBuilding | CampusField | CampusPlaza | CampusMonument
) & { mobile?: false; path?: never }

export type GuestPlace = Pick<
  CampusActor,
  'id' | 'name' | 'english' | 'kind' | 'mobile'
> & { path?: never }

interface SceneAnchor {
  group: Group
  anchor: Coordinate
  focus?: Coordinate
  box?: Bounds
  worldBounds?: Box3
  pose?: ScenePose | null
  footHeight?: number
  top?: number
  base?: number
  floor?: number
  layer?: Group
  building?: BuildingItem | null
  destination?: BuildingItem | null
  halfAxle?: number
  climbing?: boolean
  clipMaterial?: Boundary['material']
}

export interface SiteItem extends SceneAnchor {
  place: StaticPlace
  box: Bounds
}

export type BuildingItem = Building & SiteItem & { place: Building['place'] }

export interface MobileItem extends SceneAnchor {
  place: CampusActor
  pose: ScenePose | null
  full: Group
  lite: Group | null
  person: boolean
  halfLength: number
  viewRadius: number
  halfWidth: number
  halfAxle: number
  halfTrack: number
  clipMaterial: Boundary['material']
  bodyDetail: ReturnType<typeof actorDetail<Group, LimbUpdate>>
  limbs: LimbUpdate
  signal: ReturnType<ReturnType<typeof vehicleLights>['attach']> | null
  pedalLite: LimbUpdate | null
  swimLite: LimbUpdate | null
  phase: number
  waitingDate?: number
  waitingOffset?: number
  offPlate?: boolean
  riders?: number
}

export type GuestItem = SectionOccupant &
  SceneAnchor & { place: GuestPlace; building: BuildingItem; pose: ScenePose }

export interface StairItem extends SceneAnchor {
  place: GuestPlace
  building: BuildingItem
  pose: ScenePose
  climbing: true
  floor: number
  animate: LimbUpdate
}

export type WorldItem =
  SiteItem | BuildingItem | MobileItem | GuestItem | StairItem

export type PickingOwners = Map<
  import('three').Object3D,
  WorldItem | { resolve: (point: { x: number; z: number }) => WorldItem | null }
>

export const isBuilding = (
  item: WorldItem | null | undefined,
): item is BuildingItem => Boolean(item && 'shell' in item)

export const isMobile = (
  item: WorldItem | null | undefined,
): item is MobileItem => Boolean(item && 'bodyDetail' in item)
