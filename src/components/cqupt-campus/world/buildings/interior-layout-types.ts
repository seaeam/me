import type { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import type { Group } from 'three'
import type { Bounds } from '../../kernel/footprint'
import type { CampusBuilding } from '../../kernel/model-types'
import type { TrafficPath } from '../../sim/traffic/traffic-types'
import type { Doorway } from '../../sim/traffic/visit-types'
import type {
  Berth,
  FurniturePart,
  PlanPoint,
  RoomPiece,
  RoomRectangle,
  RoomSeat,
  RoomStation,
  ToWorld,
} from './room-types'

export type Fits = (
  x: number,
  y: number,
  w: number,
  d: number,
  spacing?: number,
) => boolean

export type RegisterSeat = (
  x: number,
  y: number,
  heading: number,
  deskTask: string,
) => void

export type DrawFurniture = (piece: RoomPiece, seat: RegisterSeat) => void

export type StudyDesk = (
  part: FurniturePart,
  x: number,
  y: number,
  z?: number,
) => void

export type FurnitureParts = Iterable<readonly [string, Part]>

export type AddParts = (
  parts: FurnitureParts,
  x: number,
  y: number,
  angle?: number,
) => void

export type AddRoom = (
  layout: RoomLayout,
  x: number,
  y: number,
  sign?: number,
) => void

export type MakeRoom = (
  kind: string,
  w: number,
  d: number,
  capacity?: number,
  dormLayout?: string,
) => RoomLayout

export interface IndoorPose {
  altitude?: number
  tilt?: number
  swing?: number
  gestureTime?: number
  restTime?: number
  handHeight?: number
  route?: TrafficPath | null
  distance?: number
  destination?: string
  station?: string
  score?: string | number
  carrier?: string
  tray?: string
  atShelf?: number
  docking?: number
  x: number
  y: number
  h: number
  z?: number
  speed?: number
  activity: string
  detail?: string
  seated?: boolean
  bend?: number
  hidden?: boolean
  returning?: boolean
}

export interface IndoorActor {
  id?: string
  sessionId?: string
  squad?: number
  barbell?: Group
  name?: string
  english?: string
  seatHeight?: number
  tableTennis?: boolean
  kind: string
  standing?: boolean
  roomKind?: string
  seatRank?: number
  orderWindow?: number
  trayModel?: (
    layer: Group,
    base: number,
    customer: Group,
  ) => (pose: IndoorPose) => void
  play(time: number, civil: number): IndoorPose
}

export interface RoomLayout {
  parts: FurnitureParts
  seats: RoomSeat[]
  tasks?: RoomStation[]
  berths: Berth[]
  kind?: string
  tableLight?: { kind: string; length: number; y: number }
  bedroom?: { w: number; d: number; deskHeight: number } | null
  instructor?: [number, number, number, number] | null
  board?: boolean
  chairSpacing?: number
  exits?: Map<RoomSeat, PlanPoint[]>
  treadHeight?: (v: number) => number
  customer?: (
    point: ToWorld,
    angle: number,
    id: string,
    seed?: string,
  ) => IndoorActor
  practice?: (
    point: ToWorld,
    place: CampusBuilding,
    heading: number,
    index: number,
  ) => IndoorActor[]
}

export interface CounterPlacement {
  seat: RoomSeat
  takeaway?: boolean
  specialty?: string
}

export interface LayoutContext {
  bounds: Bounds
  fits: Fits
  add: AddRoom
  room: MakeRoom
  toWorld: ToWorld
  reserved: RoomRectangle[]
  people: IndoorActor[]
}

export interface PublicZoneTools {
  fitted: (
    type: string,
    u?: number,
    v?: number,
    w?: number,
    d?: number,
    rotation?: number,
  ) => void
  furniture: (
    draw: DrawFurniture,
    u?: number,
    v?: number,
    rotation?: number,
  ) => void
  walk: (
    points: PlanPoint[],
    actions: string[],
    offset?: number,
    facings?: number[],
  ) => void
}

export type ZoneDesign = (tools: PublicZoneTools) => void

export interface FloorZones {
  entrance: PlanPoint
  zone(
    anchor: PlanPoint,
    w: number,
    d: number,
    design: ZoneDesign,
    enclosure?: string,
    sign?: number,
  ): RoomRectangle | undefined
}

export interface BedroomLayout {
  center: PlanPoint
  chair: PlanPoint
  w: number
  d: number
  angle: number
  facing: number
  deskHeight: number
}

export interface CeilingCircuit {
  kind: string
  length: number
  positions: [number, number, number, number][]
}

export type RoomEntrance = Doorway

export interface RoomBuilding {
  place: CampusBuilding
  roof: number
  levels: number
  base: number
  visit?: RoomEntrance
  entrance?: RoomEntrance | null
}

export type VisitorPlan = {
  points: PlanPoint[]
  actions: string[]
  kind?: string
}

export type DiningZone = (
  piece: RoomPiece,
  seats: RoomSeat[],
  tasks: RoomStation[],
) => VisitorPlan | void
