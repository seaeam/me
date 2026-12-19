import type { CampusBuilding } from '../../kernel/model-types'
import type { RoomSeat } from '../../world/buildings/room-types'
import type { VenueActivity } from '../../data/venues'
import { dailySample } from '../../kernel/daily-variation'

type Building = { place: Pick<CampusBuilding, 'id' | 'worldSeed' | 'center'> }
interface Occupant {
  seat?: RoomSeat
  floor?: number
  climbing?: boolean
  name?: string
  play?: unknown
  sessionId?: string
  standing?: boolean
  seatRank?: number
  deskIndex?: number
  roomKind?: string
  deskTask?: string
}
interface Programme {
  date: number
  id: string
  clockId: string
  worldSeed?: string
  offset: number
  attendance?: number
  block?: number
  from: number
  to: number
  round?: number
  breakAt: number
  duration: number
}

const pauses: Record<string, string> = {
  turningPages: 'readingPassage',
  typingNotes: 'reviewingScreen',
  catalogueSearch: 'readingResults',
  testingBoard: 'checkingConnections',
  takingNotes: 'readingNotes',
  eatingMeal: 'restingChopsticks',
  sketching: 'studyingStillLife',
}

const programmes = new WeakMap<Occupant, Programme>()

function programme(person: Occupant, building: Building, civil: number) {
  const date = Math.floor(civil / 24)
  const worldSeed = building.place.worldSeed
  let schedule = programmes.get(person)

  if (schedule?.date === date && schedule.worldSeed === worldSeed)
    return schedule

  const seat = person.seat ?? building.place.center

  const room =
    building.place.id + '/' + (person.climbing ? 'stairs' : person.floor)

  const id = room + '/' + (person.name ?? '') + '/' + seat[0] + '/' + seat[1]

  // The participants and the ball in a match run on one shared clock.
  const clockId =
    person.sessionId ?? (person.play && !person.standing ? room : id)

  schedule = {
    date,
    id,
    clockId,
    from: 0,
    to: 0,
    breakAt: 0,
    duration: 0,
    worldSeed,
    offset: 32 * dailySample(date, clockId, 'start', worldSeed),
  }
  programmes.set(person, schedule)

  return schedule
}

// Shift the uniformly spaced seat ranks together to retain each room's
// attendance proportions while changing which desks are occupied.
export function occupantRank(
  person: Occupant,
  building: Building,
  civil: number,
) {
  const { seatRank: rank, deskIndex, roomKind } = person

  if (
    rank == null ||
    deskIndex == null ||
    building.place.worldSeed == null ||
    roomKind === 'class'
  )
    return rank

  const plan = programme(person, building, civil)

  plan.attendance ??= dailySample(
    plan.date,
    building.place.id + '/' + person.floor,
    'seat attendance',
    plan.worldSeed,
  )

  return (rank + plan.attendance) % 1
}

export function occupantTime(
  person: Occupant,
  building: Building,
  elapsed: number,
  civil: number,
) {
  const plan = programme(person, building, civil)
  const period = 32
  const block = Math.floor(elapsed / period)

  if (plan.block !== block) {
    plan.block = block
    plan.from =
      4 * dailySample(plan.date, plan.clockId, 'pace' + block, plan.worldSeed)
    plan.to =
      4 *
      dailySample(plan.date, plan.clockId, 'pace' + (block + 1), plan.worldSeed)
  }

  const u = elapsed / period - block
  const blend = u * u * (3 - 2 * u)

  return elapsed + plan.offset + plan.from + (plan.to - plan.from) * blend
}

export function deskActivity(
  person: Occupant,
  building: Building,
  state: VenueActivity,
  civil: number,
) {
  const task = person.deskTask

  if (!task || !pauses[task]) return task

  const plan = programme(person, building, civil)

  if (plan.round !== state.completed) {
    plan.round = state.completed
    plan.breakAt =
      0.32 +
      0.28 *
        dailySample(plan.date, plan.id, 'pause' + plan.round, plan.worldSeed)
    plan.duration =
      0.06 +
      0.14 *
        dailySample(plan.date, plan.id, 'duration' + plan.round, plan.worldSeed)
  }

  return state.phase >= plan.breakAt &&
    state.phase < plan.breakAt + plan.duration
    ? pauses[task]
    : task
}
