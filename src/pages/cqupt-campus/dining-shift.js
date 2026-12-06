import { dailySample } from './daily-variation'
import { hourOfDay } from './teaching-day'

export function servingWindow(hour, counter) {
  return (
    counter === 1 ||
    hour < 9 ||
    (hour >= 11 && hour < 13.5) ||
    (hour >= 17 && hour < 19.5)
  )
}

const prep = {
  servingHotDish: 'checkingHotPans',
  boxingColdDish: 'preparingColdBoxes',
  pouringDrink: 'restockingCups',
}

const shifts = new WeakMap()

function shiftFor(person, civil, worldSeed) {
  const date = Math.floor(civil / 24)
  let shift = shifts.get(person)

  if (shift?.date === date) return shift

  const floor = person.floor
  const id = person.seat[0] + '/' + person.seat[1] + '/' + floor

  shift = {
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

export function counterPose(person, state, time, civil, worldSeed) {
  const {
    seat: [x, y, h],
    counter,
    takeaway,
    specialty,
  } = person

  const hour = hourOfDay(civil)

  const at = (distance) => ({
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

  if (state.open && servingWindow(hour, counter))
    return {
      ...at(0),
      activity: 'servingMeal',
      detail: takeaway ? 'packingMeal' : (specialty ?? 'portioningFood'),
    }

  if (!state.open && state.action !== 'mealPrep')
    return { ...at(0), activity: state.action }

  const shift = shiftFor(person, civil, worldSeed)
  const team = (counter + Math.floor(hour * 2) + shift.rota) % 5

  // The first server handles the occasional order. A changing pair from
  // each group of five supports the next service; the others are off shift.
  if (state.open && counter > 2 && team >= 2)
    return { ...at(0), activity: 'mealPrep', hidden: true }

  const tasks = [
    prep[specialty] ?? (takeaway ? 'stackingWrappers' : 'stirringFood'),
    'checkingStock',
    'wipingCounter',
  ]

  const phase = (time + shift.offset) / shift.interval
  const i = Math.floor(phase) % tasks.length
  const blend = Math.min(1, ((phase % 1) * shift.interval) / 1.5)
  const previous = (i + tasks.length - 1) % tasks.length
  const facing = (slot) => h + (slot === 0 && specialty ? Math.PI : 0)
  const step = (slot) => (slot === 2 ? 0.18 : 0)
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
