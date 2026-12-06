import type { ShuttleStation } from './sim/traffic/traffic-types'
import type { BilingualText, CampusLocaleCode } from './data/campus-language'
import type { FloorProgramme } from './data/floor-programmes'
import type { CampusDayType, LessonPeriod } from './sim/teaching-day'

export type Locale = CampusLocaleCode

export type Words = (chinese: string, english: string) => string

export type MapStatus = 'loading' | 'ready' | 'empty' | 'graphics' | 'failed'

export type Station = ShuttleStation

export interface ShuttleSection {
  id: string
  stations: Station[]
  lineNumber: number
}

export interface StationPin {
  id: number
  x: number
  y: number
  top: number
  left: number
}

// Fields used by place selection, model notes and the sources attached to them.
export interface CampusPlace {
  id: string
  name?: string
  kind: string
  english?: string
  description?: BilingualText
  mobile?: boolean
  use?: string
  lineNumber?: number
  fullLine?: Station[]
  stations?: Station[]
  matchSide?: number
  formerNumber?: number
  heightSource?: string
  mappedHeight?: number
  storeyEstimate?: number
  height?: number
  levels?: number
  levelsSource?: string
  storeyPhoto?: string
  storeyReference?: string
  levelsReference?: string
  ambiguousName?: string
  nameSource?: string
  mapNameNode?: number
  footprintSource?: string
  formerWay?: string | number
  entrancePhoto?: string
  department?: string
  floorFacilities?: Record<number, string>
  floorFacilitiesSource?: string
  teachingFacility?: string
  teachingLevel?: number
  groundDiningUnit?: string
  sportsFloors?: string[]
  basins?: number
  poolOutlines?: { lanes?: number }[]
  events?: { type: string }[]
  courtsIllustrated?: boolean
  courts?: readonly { center: number[]; angle: number }[]
  courtCenters?: readonly number[][]
  tennisCenters?: readonly number[][]
  standRoof?: readonly number[][]
}

export interface CampusSnapshot {
  clock: string
  weekday: number
  dayType: CampusDayType
  paused: boolean
  night: boolean
  following: boolean
  viewId?: string
  homeView?: boolean
  zoomRatio?: number
  weather?: string
  status?: string
  buildingId?: string
  levels?: number
  floorMode?: number
  hasProgramme?: boolean
  hasShop?: boolean
  hasFoodCounter?: boolean
  hasTeachingRoom?: boolean
  hasDrawingStudio?: boolean
  computerLabs?: string[]
  meetingRooms?: string[]
  services?: string[]
  visitorFloor?: number
  venueAction?: string | null
  period?: LessonPeriod | null
  fieldActivity?: { total: number; samples: { id: string; kind: string }[] }
  street?: string
  nearestStop?: { name: string; metres: number }
  direction?: string | null
  speed?: string | null
  venue?: string
  destination?: string | null
  lap?: number
  score?: number | string
  teamScores?: number[]
  carrier?: string | null
  stopName?: string
  atStop?: boolean
  inbound?: boolean
  riders?: number | null
}

export interface CampusFigure {
  locate(id: string, select?: boolean): void
  showFloor(floor: number): void
  inspect(room?: string): void
  showStops(
    stations: Station[],
    focusId?: number,
    lineNumber?: number,
    inbound?: boolean,
    busId?: string,
  ): void
  zoomBy(factor: number): void
  home(): void
  togglePause(): void
  toggleFollow(): void
  updateInk(): void
  clearSelection(): void
  cycleDay(): void
  skip(): void
  setLocale(locale: Locale): void
  dispose(): void
}

export type CardAction = [label: string, run: () => void]

export interface SelectionCard {
  kind: string
  title: string
  status?: string
  rows: [label: string, detail: string][]
  actions: string[]
  canFollow: boolean
}

export interface CardContext {
  lang: Locale
  words: Words
  control: (label: string) => string
  floorLabel: (level: number) => string
  selectedStops: Station[]
  programme?: FloorProgramme
  roomSizes?: number[]
  hasSampleRoom: boolean
  actions: CardAction[]
}
