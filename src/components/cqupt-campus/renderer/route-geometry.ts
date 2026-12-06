import type { Vector3 } from 'three'
import type { Coordinate } from '../kernel/geo-types'
import type { TrafficPoint, TrafficPath } from '../sim/traffic/traffic-types'
import {
  routeGeometry as yardRouteGeometry,
  vehicleIntent as yardVehicleIntent,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/selection'

export type RouteGround = (x: number, y: number, distance?: number) => number

interface DrawPath {
  length: number
  at(distance: number): TrafficPoint & { h?: number }
}

export interface RouteIntent {
  path: DrawPath
  closed?: boolean
  s?: number
  next?: Coordinate | null
  distanceAt?(distance: number): number
}

interface RouteData {
  points: number[]
  next: { p: Vector3 } | null
}

// Yard accepts a height sampler for every dash and a final optional stop ring.
export const routeGeometry = yardRouteGeometry as (
  intent: RouteIntent,
  person: boolean,
  sample: (x: number, y: number, distance: number) => number,
) => RouteData | null

export const vehicleIntent = (
  path: TrafficPath,
  start: number,
  stopAt?: number | null,
): RouteIntent => yardVehicleIntent(path, start, stopAt, undefined)
