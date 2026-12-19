import { dailySample } from '../../kernel/daily-variation'
import type { VenueActivity } from '../../data/venues'
import type {
  RoomBuilding,
  IndoorPose,
} from '../../world/buildings/interior-layout-types'
import type { SectionOccupant } from '../../world/buildings/section-occupant'

function preferences(person: SectionOccupant, b: RoomBuilding, day: number) {
  const seat = person.seat
  const key = b.place.id + '/' + person.floor + '/' + seat[0] + '/' + seat[1]
  const seed = b.place.worldSeed
  const draw = (purpose: string) => dailySample(day, key, purpose, seed)
  const focus = dailySample(0, key, 'attention', seed)

  return {
    day,
    draw,
    focus,
    pace: 0.78 + 0.47 * draw('tempo'),
    duration: 4 + 4 * focus + 2 * draw('attention'),
    round: NaN,
    choice: 0,
  }
}

const plans = new WeakMap<SectionOccupant, ReturnType<typeof preferences>>()

function profile(person: SectionOccupant, b: RoomBuilding, day: number) {
  let plan = plans.get(person)

  if (plan?.day !== day) {
    plan = preferences(person, b, day)
    plans.set(person, plan)
  }

  return plan
}

export function mealChoice(
  person: SectionOccupant,
  b: RoomBuilding,
  civil: number,
) {
  const { draw } = profile(person, b, Math.floor(civil / 24))
  const h = civil % 24
  const n = draw(h < 10 ? 'breakfast' : h < 15 ? 'lunch' : 'dinner')

  return n < 0.32
    ? 'soup'
    : n < 0.53
      ? 'noodles'
      : n < 0.7
        ? 'dumplings'
        : 'rice'
}

// A generic seat has no real destination outside the bay. Only some breaks
// include getting up. Key both halves to the same break across the phase wrap.
export function seatBreak(
  person: SectionOccupant,
  b: RoomBuilding,
  state: VenueActivity,
  civil: number,
) {
  if (!b.place.worldSeed || !['leave', 'enter'].includes(state.action ?? ''))
    return state

  const n = state.completed + (state.action === 'leave' ? 1 : 0)
  const { draw, focus } = profile(person, b, Math.floor(civil / 24))

  if (draw('stand ' + n) < 0.28 - 0.17 * focus) return state

  return { ...state, action: person.roomKind as VenueActivity['action'] }
}

export function personalAction(
  person: SectionOccupant,
  b: RoomBuilding,
  p: IndoorPose,
  time: number,
  civil: number,
  task?: string,
) {
  if (
    !b.place.worldSeed ||
    person.instructor ||
    person.counter ||
    person.sessionId ||
    person.kind === 'ball'
  )
    return
  if (p.restTime != null && person.bed) {
    const { draw } = profile(person, b, Math.floor((civil - 12) / 24))
    const limit = 2.6 + 4.5 * draw('night reading')

    if (p.restTime < limit && draw('bed phone') < 0.54)
      return { detail: 'bedPhone', time: (4 * p.restTime) / limit }

    return
  }
  if (
    p.activity === 'sleeping' ||
    p.activity === 'waking' ||
    p.activity === 'bedtime' ||
    p.speed ||
    p.station
  )
    return
  if (!p.seated) {
    return
  }

  const plan = profile(person, b, Math.floor(civil / 24))
  const { pace, draw, focus } = plan
  const eating = task === 'eatingMeal' || task === 'restingChopsticks'
  const duration = eating ? 4.8 / pace : plan.duration
  const round = Math.floor(time / duration)

  if (plan.round !== round) {
    plan.round = round
    plan.choice = draw('break ' + round)
  }

  const n = plan.choice
  const local = time - round * duration
  const t = local / duration
  const beat = (detail: string) => ({ detail, time: time * pace })
  const drink = () => ({ detail: 'sippingWater', time: 2.5 * t })
  const phone = () => ({ detail: 'readingMessages', time: 4 * t })

  if (eating) {
    if (n < 0.11) return drink()
    if (n < 0.19) return phone()

    const spoon = person.meal && mealChoice(person, b, civil) === 'soup'

    if (n < 0.28) return beat(spoon ? 'restingSpoon' : 'restingChopsticks')

    const cycle = local * pace

    if (cycle > 3.6) return beat(spoon ? 'restingSpoon' : 'restingChopsticks')

    return {
      detail: spoon ? 'usingSpoon' : 'eatingMeal',
      time: (cycle * Math.PI) / (1.8 * 1.7),
    }
  }
  if (person.lesson && p.activity === 'class') {
    if (task === 'raisingHand' || task === 'answeringQuestion') return
    if (n < 0.24) return beat('checkingNotes')
    if (n < 0.5) return beat('takingNotes')

    return beat('listeningInClass')
  }
  if (p.activity === 'inAudience' && !task) {
    if (n < 0.26) return beat('checkingNotes')
    if (n < 0.38) return beat('restingHands')

    return beat('listeningToTalk')
  }
  if (person.play || (person.classWalk && p.activity !== 'selfStudy')) return
  if (person.bed) {
    if (n < 0.21 + (1 - focus) * 0.15) return phone()
    if (n < 0.41) return beat('restingEyes')
    if (n < 0.48) return drink()
    if (person.deskTask === 'typingNotes' && n < 0.82)
      return beat(n < 0.66 ? 'laptopGame' : 'watchingVideo')
  }
  if (n < 0.08) return drink()
  if (n < 0.16) return beat('restingEyes')
  if (n < 0.21) return beat('looseningShoulders')
  if (n < 0.26 && person.roomKind !== 'lab') return phone()
  if (!task) return beat(n < 0.54 ? 'lookingAroundSeat' : 'restingHands')
  if (task === 'turningPages' && n < 0.47) return beat('readingPassage')
  if (task === 'typingNotes' && n < 0.48) return beat('reviewingScreen')
  if (task === 'takingNotes' && n < 0.5) return beat('readingNotes')
  if (task === 'testingBoard' && n < 0.47) return beat('checkingConnections')
  if (task === 'listeningInClass' || task === 'listeningToTalk')
    return beat(n < 0.62 ? 'checkingNotes' : task)

  return beat(task)
}
