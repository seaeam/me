import type { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import type { Coordinate } from '../../kernel/geo-types'

export type PlanPoint = Coordinate

export type PointAtHeight = [x: number, y: number, height: number]

export type ToWorld = (x: number, y: number) => PlanPoint

export type RoomSeat = [
  x: number,
  y: number,
  heading: number,
  floorHeight: number,
  seatHeight?: number,
  aisleDistance?: number,
]

export interface RoomTrip {
  stops: PlanPoint[]
  facing: number
  task: string
}

export interface RoomStation {
  table?: { height?: number; reach?: number }
  deskTask?: string
  spine?: PointAtHeight
  trip?: RoomTrip
}

export interface Berth {
  ladderDelay?: number
  foot: PointAtHeight
  beside: PlanPoint
  approach?: PlanPoint[]
}

export interface InstalledBed {
  ladderDelay?: number
  foot: PointAtHeight
  h: number
  approach: PlanPoint[]
}

export interface RoomRectangle {
  x: number
  y: number
  w: number
  d: number
}

export type FurnitureTone = 'n' | 'k' | 'g' | 'gs' | 's' | 'w' | 'body' | 'lamp'

export interface FurniturePart {
  seg(
    stroke: string,
    a: { x: number; y: number; z: number },
    b: { x: number; y: number; z: number },
  ): void
  extrude(
    points: PointAtHeight[],
    offset: PointAtHeight,
    tone?: FurnitureTone,
    options?: { seams?: boolean; lines?: boolean },
  ): void
  put(part: Part, x: number, y: number, angle?: number, height?: number): void
  box(
    x: number,
    y: number,
    z: number,
    width: number,
    depth: number,
    height: number,
    tone?: FurnitureTone,
  ): void
  cylY(
    x: number,
    y: number,
    z: number,
    radius: number,
    length: number,
    sides: number,
    tone?: FurnitureTone,
  ): void
  cylZ(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    sides: number,
    tone?: FurnitureTone,
  ): void
}

export type RoomPiece = (name: string) => FurniturePart

export interface MovingProp {
  visible: boolean
  position: { set(x: number, y: number, z: number): void }
  rotation: { y: number; z: number }
  clone(): MovingProp
}

export interface PropLayer {
  add(prop: MovingProp): void
}

export interface DiningSpots {
  dine: { at: PlanPoint; h: number }[]
}
