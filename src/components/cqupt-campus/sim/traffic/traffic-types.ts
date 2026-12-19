import type { Coordinate } from '../../kernel/geo-types'

export interface TrafficPoint {
  x: number
  y: number
}

export interface Heading extends TrafficPoint {
  h: number
}

export type Footprint = readonly [halfLength: number, halfWidth: number]

export interface TrafficPath {
  length: number
  closed?: boolean
  at(distance: number): Heading
}

export interface Junction {
  key: string
  distance: number
  entry?: string
  movement?: string
  bend?: boolean
  opposingCoachTurn?: boolean
}

export interface ShuttleStation {
  id: number
  name: string
  english: string
  center: number[]
}

export interface ServiceStop {
  along: number
  number?: number
  station?: ShuttleStation
  arrival?: number
}

export interface TimedStop extends ServiceStop {
  number: number
  arrival: number
}

export interface Road extends TrafficPath {
  passingOffset?: number
  approaches?: Coordinate[][]
  streets?: readonly { from: number; to: number; name: string }[]
  junctions?: readonly Junction[]
  conflicts?: readonly Junction[]
  stations?: readonly ServiceStop[]
}

export interface Timetable {
  road: Road
  start: number
  end: number
  dwell: number
  stops: TimedStop[]
  lastDoorsClose?: number
  timeAt(distance: number): number
}

export interface RoadPose extends Heading {
  speed: number
  hidden?: boolean
  indoor?: boolean | string | null
  waitingFor?: string
  activity?: string | null
  distance?: number
  returning?: boolean
  road?: Road
  roadAlong?: number
  timetable?: Timetable
  nextStopAlong?: number | null
}
