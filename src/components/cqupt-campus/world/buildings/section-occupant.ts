import type { Group } from 'three'
import type { limbPose } from '../../models/actor-model'
import type { classroomExchange } from '../../sim/activities/classroom-exchange'
import type {
  classroomSchedule,
  classroomWalk,
  instructorWalk,
} from '../../sim/activities/classroom-walk'
import type { deskVisit } from '../../sim/activities/indoor-task'
import type { IndoorActor, IndoorPose } from './interior-layout-types'
import type { InstalledBed, RoomSeat } from './room-types'

export interface ClassroomGroup {
  seats: RoomSeat[]
  board?: boolean
  instructor?: () => ReturnType<typeof instructorWalk>
  walk?: (
    index: number,
    schedule: ReturnType<typeof classroomSchedule>,
    earliest: number,
    studySeat: boolean,
  ) => ReturnType<typeof classroomWalk>
}

export interface SectionOccupant extends Partial<IndoorActor> {
  id?: string
  group: Group
  layer: Group
  floor: number
  seat: RoomSeat
  animate: ReturnType<typeof limbPose>
  lesson?: Parameters<typeof classroomExchange>[0]
  counter?: number
  takeaway?: boolean
  specialty?: string
  deskIndex?: number
  deskTask?: string
  studySeat?: boolean
  bed?: InstalledBed
  instructor?: ReturnType<typeof instructorWalk>['pose']
  classWalk?: ReturnType<typeof classroomWalk>
  excursion?: ReturnType<typeof deskVisit>
  routine?: (hour: number, delay: number, night: number) => IndoorPose | null
  meal?: (dish?: import('../../models/meal-tray').Dish) => void
  moveTray?: (pose: IndoorPose, phase: number) => void
  turnPage?: (reading: boolean, time: number) => void
  drawChalk?: (amount?: number) => void
}
