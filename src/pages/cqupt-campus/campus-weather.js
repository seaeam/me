import { dailySample } from './daily-variation'
import { hourOfDay } from './teaching-day'

// Forecasts are shared by the sky, outdoor matches and both swimming pools.
// Keep a small cache because all three ask for the same day each visual frame.
const forecasts = new Map()

function forecast(date, seed) {
  const key = date + '/' + seed

  if (!forecasts.has(key)) {
    const draw = (purpose) => dailySample(date, 'campus weather', purpose, seed)
    const rainy = draw('rain') < 0.6
    const onset = 6 + 12 * draw('onset')

    if (forecasts.size >= 16) forecasts.delete(forecasts.keys().next().value)

    forecasts.set(key, {
      start: rainy ? onset : Infinity,
      end: rainy ? onset + 1.6 + 3.1 * draw('duration') : Infinity,
      peak: 0.52 + 0.48 * draw('strength'),
      mist: draw('mist') < 0.5 ? 0.55 + 0.45 * draw('visibility') : 0,
    })
  }

  return forecasts.get(key)
}

export function showerWindow(time, civil, seed) {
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
