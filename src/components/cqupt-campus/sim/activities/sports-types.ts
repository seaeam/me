import type { CampusActor, CampusPose } from '../traffic/actor-types'
import type { Road } from '../traffic/traffic-types'
import type { Doorway } from '../traffic/visit-types'
import type { TrafficPath } from '../traffic/traffic-types'

export type SportsRegistration = (
  kind: string,
  path: Road | null,
  pose: CampusActor['pose'],
) => CampusActor

export type DailyPlay = (time: number, date: number) => CampusPose

export type ShelterRoute = TrafficPath & { destination?: string } & (
    | { forecourt: true; entrance?: undefined; threshold?: undefined }
    | { forecourt: false; entrance: Doorway; threshold: number }
  )
