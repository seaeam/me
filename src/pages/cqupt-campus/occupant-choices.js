import { dailySample } from './daily-variation'

const pauses = {
  turningPages: 'readingPassage',
  typingNotes: 'reviewingScreen',
  catalogueSearch: 'readingResults',
  testingBoard: 'checkingConnections',
  takingNotes: 'readingNotes',
  eatingMeal: 'restingChopsticks',
  sketching: 'studyingStillLife',
}

const programmes = new WeakMap()

function programme(person, building, civil) {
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
  const clockId = person.play && !person.standing ? room : id

  schedule = {
    date,
    id,
    clockId,
    worldSeed,
    offset: 32 * dailySample(date, clockId, 'start', worldSeed),
  }
  programmes.set(person, schedule)

  return schedule
}

// Shift the uniformly spaced seat ranks together to retain each room's
// attendance proportions while changing which desks are occupied.
export function occupantRank(person, building, civil) {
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

export function occupantTime(person, building, elapsed, civil) {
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

export function deskActivity(person, building, state, civil) {
  const task = person.deskTask

  if (!pauses[task]) return task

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
