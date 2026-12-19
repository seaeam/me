import type {
  Road,
  RoadPose,
  Footprint,
  Heading,
  ShuttleStation,
  TrafficPath,
  TrafficPoint,
} from './traffic-types'
import type { LaneChange } from './passing-lane'
import type { Visit, ClearWalk } from './visit-types'
import type { Trip } from './shuttle-journey'
import type { Coordinate } from '../../kernel/geo-types'
import type { CampusField } from '../../kernel/model-types'
import type { shelterWalk } from '../activities/shelter-walk'

export interface CampusPose extends RoadPose {
  route?: TrafficPath | null
  walkingHome?: boolean
  entrance?: string | null
  entranceDistance?: number
  waiting?: boolean
  seated?: boolean
  ramp?: number
  atStop?: number
  atStopNumber?: number | null
  atStation?: ShuttleStation | null
  nextStation?: ShuttleStation | null
  nextStopNumber?: number | null
  waitingFor?: string
  secondsToSeat?: number
  secondsToDestination?: number
  secondsToExit?: number
  remainingLayover?: number
  dwellToExit?: number
  joinedWalk?: boolean
  terminal?: boolean
  destinationAlong?: number
  destination?: string | null
  destinationEnglish?: string
  venue?: string | null
  venueEnglish?: string
  opacity?: number
  gestureTime?: number
  detail?: string | null
  inbound?: boolean
  carrier?: string | null
  lateral?: number
  passingSide?: number
  acceleration?: number
  handHeight?: number
  striker?: string
  carryBall?: boolean
  surfaceHeight?: number
  altitude?: number
  partySize?: number
  cycle?: number
  canStartAtGate?: boolean
  forecourt?: boolean
  station?: string | boolean
  lap?: number
  score?: number | string
  teamScores?: number[]
  playStyle?: string
  swing?: number
  bend?: number
}

export interface Stopover {
  arrival: CampusPose
  pose: CampusPose
  open(civil: number): boolean
  step(
    dt: number,
    leaving: boolean,
    canStep: (pose: CampusPose, moving?: boolean) => boolean,
  ): CampusPose | null
  yieldPassage?(from: Heading, next: Heading, halfWidth: number): void
}

export interface CampusActor {
  id: string
  name: string
  english: string
  kind: string
  mobile: boolean
  path?: Road | null
  returnApproaches?: Coordinate[][]
  pose(time: number, civil?: number): CampusPose
  worldSeed?: string
  clearSidewalk?: ClearWalk
  canWaitAt?: ClearWalk
  visit?: Visit
  service?: { rank: number }
  lineNumber?: number
  entryClock?: number
  cruise?: number
  cruiseForDay?(date: number): number
  returnDelay?(pose: CampusPose): number
  stopover?(pose: CampusPose, civil: number): Stopover | null
  pauseOutside?(pose: CampusPose, civil: number): Stopover
  venueId?: string
  discipline?: string
  vehicleId?: string
  shuttleTrip?: Trip
  stations?: ShuttleStation[]
  fullLine?: ShuttleStation[]
  boardingStops?: [Map<number, Coordinate>, Map<number, Coordinate>]
  matchSide?: number
  sport?: { walk: ReturnType<typeof shelterWalk>; field: CampusField }
}

export interface WalkingBody {
  actor: CampusActor
  pose: CampusPose
  size: Footprint
  clock?: number
  offset?: Coordinate
  stopover?: Stopover | null
  passing?: { blocker: WalkingBody; side: number } | null
}

export type RosterTraveller = Omit<Traveller, 'size'> & { size?: Footprint }

export interface Traveller extends WalkingBody {
  clock: number
  offset: Coordinate
  waited: number
  awaitingEntry?: boolean
  offDuty?: boolean
  classVisit?: boolean
  overtake?: LaneChange
  aheadClock?: number
  ahead?: CampusPose[]
  passengerReady?: boolean
  partySize?: number
  tripCycle?: number
  spot?: TrafficPoint | null
  queuedAt?: number
  braking?: boolean
  cruiseLimit?: number
  yieldTo?: {
    vehicle: WalkingBody
    clock: number
    backed: number
    wait: number
  } | null
}
