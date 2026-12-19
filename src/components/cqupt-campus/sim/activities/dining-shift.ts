import type { RoomSeat } from '../../world/buildings/room-types'
import type { VenueActivity } from '../../data/venues'
import { dailySample } from '../../kernel/daily-variation'
import { hourOfDay } from '../teaching-day'

interface Server {
  seat: RoomSeat
  floor: number
  counter: number
  takeaway?: boolean
  specialty?: string
}
interface Shift {
  seed?: string
  date: number
  offset: number
  interval: number
  rota: number
}

export function servingWindow(hour: number, counter: number) {
  return (
    counter === 1 ||
    hour < 9 ||
    (hour >= 11 && hour < 13.5) ||
    (hour >= 17 && hour < 19.5)
  )
}

const prep: Record<string, string> = {
  servingHotDish: 'checkingHotPans',
  boxingColdDish: 'preparingColdBoxes',
  pouringDrink: 'restockingCups',
}

const shifts = new WeakMap<Server, Shift>()

function shiftFor(person: Server, civil: number, worldSeed?: string) {
  const date = Math.floor(civil / 24)
  let shift = shifts.get(person)

  if (shift?.date === date && shift.seed === worldSeed) return shift

  const floor = person.floor
  const id = person.seat[0] + '/' + person.seat[1] + '/' + floor

  shift = {
    seed: worldSeed,
    date,
    offset: 48 * dailySample(date, id, 'prep-start', worldSeed),
    interval: 10 + 6 * dailySample(date, id, 'prep-duration', worldSeed),
    rota: Math.floor(
      5 * dailySample(date, 'floor-' + floor, 'kitchen-rota', worldSeed),
    ),
  }
  shifts.set(person, shift)

  return shift
}

function orderTask(shift: Shift, time: number, hour: number, serve: string) {
  const phase = (time + shift.offset) / (shift.interval * 0.65)
  const order = Math.floor(phase)
  // A single open counter covers the quiet hours between meal rushes.
  const busy = servingWindow(hour, 2)

  const share =
    (busy ? 0.72 : 0.2) +
    0.12 * dailySample(shift.date, shift.offset, 'order ' + order, shift.seed)

  const u = phase - order

  if (u < share) return serve
  if (u < share + (1 - share) * 0.48) return 'awaitingOrder'

  return order % 2 ? 'checkingStock' : 'wipingCounter'
}

export function counterPose(
  person: Server,
  state: VenueActivity,
  time: number,
  civil: number,
  worldSeed?: string,
) {
  const {
    seat: [x, y, h],
    counter,
    takeaway,
    specialty,
  } = person

  const hour = hourOfDay(civil)

  const at = (distance: number) => ({
    x: x + distance * Math.cos(h),
    y: y + distance * Math.sin(h),
    h,
  })

  if (state.action === 'closing') {
    const step = Math.min(1, state.phase * 6)
    const stride = takeaway ? 0.23 : 0.18

    return {
      ...at(stride * step),
      speed: step < 1 ? stride / 0.625 : 0,
      activity: 'cleaningCounter',
      detail: step === 1 ? 'wipingCounter' : undefined,
    }
  }

  if (state.open && servingWindow(hour, counter)) {
    const serve = takeaway ? 'packingMeal' : (specialty ?? 'portioningFood')

    const detail = worldSeed
      ? orderTask(shiftFor(person, civil, worldSeed), time, hour, serve)
      : serve

    return {
      ...at(0),
      activity: 'servingMeal',
      detail,
    }
  }

  if (!state.open && state.action !== 'mealPrep')
    return { ...at(0), activity: state.action ?? 'closed' }

  const shift = shiftFor(person, civil, worldSeed)
  const team = (counter + Math.floor(hour * 2) + shift.rota) % 5

  // The first server handles the occasional order. A changing pair from
  // each group of five supports the next service; the others are off shift.
  if (state.open && counter > 2 && team >= 2)
    return { ...at(0), activity: 'mealPrep', hidden: true }

  const tasks = [
    prep[specialty ?? ''] ?? (takeaway ? 'stackingWrappers' : 'stirringFood'),
    'checkingStock',
    'wipingCounter',
  ]

  const phase = (time + shift.offset) / shift.interval
  const i = Math.floor(phase) % tasks.length
  const blend = Math.min(1, ((phase % 1) * shift.interval) / 1.5)
  const previous = (i + tasks.length - 1) % tasks.length
  const facing = (slot: number) => h + (slot === 0 && specialty ? Math.PI : 0)
  const step = (slot: number) => (slot === 2 ? 0.18 : 0)
  const start = facing(previous)
  const turn = facing(i) - start
  const k = blend * blend * (3 - 2 * blend)

  return {
    ...at(step(previous) + (step(i) - step(previous)) * k),
    h: start + turn * k,
    activity: 'mealPrep',
    detail: blend < 1 ? 'changingPrepTask' : tasks[i],
  }
}
