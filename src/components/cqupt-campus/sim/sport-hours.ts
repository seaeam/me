import { dailySample } from '../kernel/daily-variation'
import { hourOfDay } from './teaching-day'

// All members of a team, including its ball, use the same booking. Independent
// runners can arrive at different times. The legal hours always bound the slot.
export function practiceEnd(id: string, seed?: string | null) {
  let date: number | undefined,
    opens = 7,
    closes = 21

  return (civil: number) => {
    const day = Math.floor(civil / 24)

    if (day !== date) {
      date = day
      if (seed == null) {
        opens = 7
        closes = 21
      } else {
        const draw = (purpose: string) => dailySample(day, id, purpose, seed)

        opens =
          draw('rest day') < 0.14 ? Infinity : 7 + 2.4 * draw('practice starts')
        closes = 21 - 2.3 * draw('practice ends')
      }
    }

    const h = hourOfDay(civil)

    return h >= opens && h < closes ? closes : 0
  }
}
