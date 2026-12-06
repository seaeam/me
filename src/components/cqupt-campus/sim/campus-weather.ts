import { dailySample } from '../kernel/daily-variation'
import { hourOfDay } from './teaching-day'

// Forecasts are shared by the sky, outdoor matches and both swimming pools.
// Keep a small cache because all three ask for the same day each visual frame.
interface Forecast {
  start: number
  end: number
  peak: number
  mist: number
}

const forecasts = new Map<string, Forecast>()

function forecast(date: number, seed: string) {
  const key = date + '/' + seed

  const cached = forecasts.get(key)

  if (cached) return cached

  const draw = (purpose: string) =>
    dailySample(date, 'campus weather', purpose, seed)

  const rainy = draw('rain') < 0.6
  const onset = 6 + 12 * draw('onset')

  const oldest = forecasts.keys().next()

  if (forecasts.size >= 16 && !oldest.done) forecasts.delete(oldest.value)

  const result = {
    start: rainy ? onset : Infinity,
    end: rainy ? onset + 1.6 + 3.1 * draw('duration') : Infinity,
    peak: 0.52 + 0.48 * draw('strength'),
    mist: draw('mist') < 0.5 ? 0.55 + 0.45 * draw('visibility') : 0,
  }

  forecasts.set(key, result)

  return result
}

export function showerWindow(
  time: number,
  civil: number,
  seed?: string | null,
) {
  if (seed == null) {
    const cycle = Math.floor(time / 360)
    const start = cycle * 360 + 98 + ((cycle * 67) % 87)

    return { start, end: start + 62, peak: 1, mist: cycle % 3 === 0 ? 1 : 0 }
  }

  const day = Math.floor(civil / 24)
  const f = forecast(day, seed)
  const midnight = time - 15 * hourOfDay(civil)

  return {
    start: midnight + 15 * f.start,
    end: midnight + 15 * f.end,
    peak: f.peak,
    mist: f.mist,
  }
}
