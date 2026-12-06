import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { courtAxes } from './court'
import { surveyFoundation } from './foundation-survey'
import { showerWindow } from './sport-session'
import { hourOfDay, simulationStartHour } from './teaching-day'

export const poolFreeboard = 0.13

export function poolBasins(field) {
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

export function poolLanes({ ring: [a, b, c, d], lanes = 0 }) {
  return Array.from({ length: lanes }, (_, index) => {
    const fraction = (index + 0.5) / lanes

    return [
      a.map((v, i) => v + fraction * (b[i] - v)),
      d.map((v, i) => v + fraction * (c[i] - v)),
    ]
  })
}

export function swimPractice(field, elevation, add) {
  const surfaceHeight = surveyFoundation(field, elevation).base - poolFreeboard

  for (const [basin, outline] of poolBasins(field).entries())
    for (const [lane, ends] of poolLanes(outline).entries()) {
      if (lane % 3 !== 1) continue

      const path = new Path(ends, 0)
      const speed = 0.9 + ((lane + basin) % 4) * 0.12
      // Leave enough room for the extended hand on each turn.
      const length = path.length - 2
      const delay = (lane + 2 * basin) % 6
      const rest = 1.5 + ((lane + basin) % 3)

      add('swimmer', path, (time, civil = simulationStartHour + time / 15) => {
        const { start, end } = showerWindow(time)
        const hour = hourOfDay(civil)

        const from =
          Math.max(
            time + (7 - hour) * 15,
            time >= end ? end : showerWindow(time - 360).end,
          ) + delay

        const until = Math.min(
          time + (21 - hour) * 15,
          time < start ? start : showerWindow(time + 360).start,
        )

        const duration = until - rest - from
        const lengths = Math.round((duration * speed) / length)

        const open =
          time >= from &&
          time < until &&
          (time < start || time >= end) &&
          lengths > 0

        const progress = Math.max(0, Math.min(1, (time - from) / duration))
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
          activity: !open ? 'offDuty' : progress === 1 ? 'resting' : 'swimming',
          venue: field.name,
        }
      })
    }
}
