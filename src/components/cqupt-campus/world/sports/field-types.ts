import type { Coordinate } from '../../kernel/geo-types'
import type { CampusPose } from '../../sim/traffic/actor-types'

export type PlanAt = (x: number, y: number) => Coordinate

export type DrawField = (
  points: Coordinate[],
  color: string,
  stroke: boolean,
) => void

export interface Basin {
  ring: Coordinate[]
  lanes?: number
}

export interface BasketballField {
  frame: Coordinate[]
  hoop?: Coordinate
  name?: string
  sessionId?: string | null
  worldSeed?: string
  scrimmage?: boolean
}

export interface BasketballPose extends Pick<
  CampusPose,
  'x' | 'y' | 'h' | 'speed' | 'handHeight' | 'gestureTime' | 'altitude'
> {
  activity: string
  playStyle: string
  score: number
  teamScores?: number[]
  venue: string | null
  carrier?: string
  detail?: string
}

export type PlayPose = (time: number, civil?: number) => BasketballPose

export type RegisterPlayer = (
  kind: 'player' | 'ball',
  path: null,
  pose: PlayPose,
) => {
  id: string
  pose: (time: number, civil?: number) => Pick<CampusPose, 'speed'>
}
