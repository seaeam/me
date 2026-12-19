import { dailySample } from '../kernel/daily-variation'
import { hourOfDay } from './teaching-day'

// All members of a team, including its ball, use the same booking. Independent
// runners can arrive at different times. The legal hours always bound the slot.
export function practiceEnd(id: string, seed?: string | null) {
  let date: number | undefined,
    opens = 7,
    closes = 21,
    breakStart = Infinity,
    resume = Infinity

  return (civil: number) => {
    const day = Math.floor(civil / 24)

    if (day !== date) {
      date = day
      if (seed == null) {
        opens = 7
        closes = 21
      } else {
        const draw = (purpose: string) => dailySample(day, id, purpose, seed)

        const session = draw('training session')

        opens = 7 + 2.4 * draw('practice starts')
        breakStart = 11 + 1.45 * draw('lunch')
        resume = 13.15 + 2.8 * draw('return')
        if (session < 0.14) opens = resume = Infinity
        else if (session < 0.37) resume = Infinity
        else if (session < 0.7) opens = Infinity

        closes = 21 - 2.3 * draw('practice ends')
      }
    }

    const h = hourOfDay(civil)

    if (h >= opens && h < breakStart && h < closes)
      return Math.min(breakStart, closes)

    return h >= resume && h < closes ? closes : 0
  }
}
