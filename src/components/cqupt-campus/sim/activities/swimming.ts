import type { SportsRegistration } from './sports-types'
import type { CampusField } from '../../kernel/model-types'
import type { Coordinate } from '../../kernel/geo-types'
import { CampusPath as Path } from '../traffic/campus-path'
import { dailySample } from '../../kernel/daily-variation'
import { courtAxes } from '../../world/sports/court'
import { surveyFoundation } from '../../kernel/foundation-survey'
import { showerWindow } from '../campus-weather'
import { hourOfDay, simulationStartHour } from '../teaching-day'

export const poolFreeboard = 0.13

export function poolBasins(field: CampusField) {
  if (field.poolOutlines) return field.poolOutlines

  const { point, ab, bc } = courtAxes(field.frame)
  const lanes = Math.max(2, Math.round((0.4 * Math.min(ab, bc)) / 2.5))

  return [0.055, 0.545].map((side) => ({
    lanes,
    ring: [
      point(0.055, side),
      point(0.055, side + 0.4),
      point(0.69, side + 0.4),
      point(0.69, side),
      point(0.055, side),
    ],
  }))
}

export function poolLanes({
  ring: [a, b, c, d],
  lanes = 0,
}: {
  ring: readonly (readonly number[])[]
  lanes?: number
}): Coordinate[][] {
  return Array.from({ length: lanes }, (_, index) => {
    const fraction = (index + 0.5) / lanes

    return [
      [a[0] + fraction * (b[0] - a[0]), a[1] + fraction * (b[1] - a[1])],
      [d[0] + fraction * (c[0] - d[0]), d[1] + fraction * (c[1] - d[1])],
    ]
  })
}

export function swimPractice(
  field: CampusField,
  elevation: (x: number, y: number) => number,
  add: SportsRegistration,
) {
  const surfaceHeight = surveyFoundation(field, elevation).base - poolFreeboard

  for (const [basin, outline] of poolBasins(field).entries())
    for (const [lane, ends] of poolLanes(outline).entries()) {
      if (lane % 3 !== 1) continue

      const path = new Path(ends, 0)
      const swimmer = field.name + '-' + basin + '-' + lane

      let date = NaN,
        style = 'frontCrawl',
        speed = 0,
        bookings: { opens: number; closes: number }[] = []

      // Leave enough room for the extended hand on each turn.
      const length = path.length - 2
      const delay = (lane + 2 * basin) % 6
      const rest = 1.5 + ((lane + basin) % 3)

      const actor = add(
        'swimmer',
        path,
        (time, civil = simulationStartHour + time / 15) => {
          const day = Math.floor(civil / 24)

          if (date !== day) {
            date = day
            style =
              dailySample(day, swimmer, 'stroke', field.worldSeed) < 0.5
                ? 'breaststroke'
                : 'frontCrawl'
            speed =
              (style === 'frontCrawl' ? 1.16 : 0.9) +
              0.25 * dailySample(day, swimmer, 'pace', field.worldSeed)
            bookings = ['morning', 'afternoon'].map((slot, i) => {
              if (field.worldSeed == null) return { opens: 7, closes: 21 }

              const draw = (id: string, purpose: string) =>
                dailySample(day, id, slot + ' ' + purpose, field.worldSeed)

              const density = draw(field.id, 'pool use')

              const reserved =
                density > 0.2 && draw(swimmer, 'lane') < 0.22 + 0.7 * density

              return {
                opens: reserved
                  ? (i ? 13.15 : 7.1) + 1.65 * draw(field.id, 'admission')
                  : Infinity,
                closes:
                  (i ? 18.8 : 11.7) +
                  (i ? 1.9 : 1.05) * draw(field.id, 'closing'),
              }
            })
          }

          const { start, end } = showerWindow(time, civil, field.worldSeed)
          const hour = hourOfDay(civil)
          const { opens, closes } = bookings[Number(hour >= 13)]

          const from =
            Math.max(
              time + (opens - hour) * 15,
              time >= end ? end : -Infinity,
            ) + delay

          const until = Math.min(
            time + (closes - hour) * 15,
            time < start ? start : Infinity,
          )

          const duration = Math.max(0, until - rest - from)
          const lengths = Math.round((duration * speed) / length)

          const open =
            time >= from &&
            time < until &&
            (time < start || time >= end) &&
            lengths > 0

          const progress =
            duration > 0
              ? Math.max(0, Math.min(1, (time - from) / duration))
              : 0

          const travelled = Math.max(0, lengths) * progress
          const along = travelled % 2
          const returning = along >= 1
          const distance = 1 + length * (returning ? 2 - along : along)
          const pose = path.at(distance)

          return {
            ...pose,
            h: pose.h + (returning ? Math.PI : 0),
            distance,
            route: path,
            returning,
            speed: open && progress < 1 ? (lengths * length) / duration : 0,
            surfaceHeight,
            hidden: !open,
            detail: open && progress < 1 ? style : undefined,
            activity: !open
              ? 'offDuty'
              : progress === 1
                ? 'resting'
                : 'swimming',
            venue: field.name,
          }
        },
      )

      actor.venueId = field.id
    }
}
