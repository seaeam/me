import type { Visit } from './visit-types'
import {
  chairFront,
  chairTime,
  chairTransfer,
} from '../activities/chair-motion'

// A short level landing joins the last tread to the threshold. Rise and
// going are dimensions of the model, shared by the drawing and walking pace.
export function entranceFlight(run: number, rise: number, minimumSteps = 0) {
  if (!minimumSteps && Math.abs(rise) <= run * 0.1) return null

  const count = Math.max(minimumSteps, Math.ceil(Math.abs(rise) / 0.18))

  return { count, riser: rise / count, going: (run - 0.6) / count }
}

export function entranceJourney(visit: Visit | undefined, cruise: number) {
  if (!visit) return

  const { path, gate, run, flight } = visit
  const pace = flight ? Math.min(1, flight.going * 1.8) : cruise
  const front = path.length - chairFront
  const toe = gate - run

  const segments: {
    start: number
    elapsed: number
    until: number
    previous: number
    acceleration: number
  }[] = []

  let start = 0,
    elapsed = 0,
    previous = cruise

  for (const [end, speed] of [
    [Math.max(0, toe - 1), cruise],
    [toe, pace],
    [gate, pace],
    [Math.min(front - 0.5, gate + 1), cruise],
    [front - 0.5, cruise],
    [front, 0],
  ]) {
    if (end <= start) continue

    const duration = (2 * (end - start)) / (previous + speed)
    const acceleration = (speed - previous) / duration

    segments.push({
      start,
      elapsed,
      until: elapsed + duration,
      previous,
      acceleration,
    })
    elapsed += duration
    start = end
    previous = speed
  }

  const walkHeading = path.at(front - 0.001).h
  const duration = elapsed + chairTime

  const at = (seconds: number, returning = false) => {
    const segment = segments.find((s) => seconds < s.until)

    if (!segment) {
      const transfer = chairTransfer(
        duration - seconds,
        visit.chairHeading,
        walkHeading + (returning ? Math.PI : 0),
      )

      return {
        distance: path.length - transfer.distance,
        speed: 0,
        bend: transfer.bend,
        chairHeading: transfer.h,
      }
    }

    const t = Math.max(0, seconds - segment.elapsed)
    const speed = segment.previous + t * segment.acceleration

    return {
      distance: segment.start + (t * (segment.previous + speed)) / 2,
      speed,
    }
  }

  return [
    { duration, at },
    {
      duration,
      at(t: number) {
        const motion = at(duration - t, true)

        return { ...motion, distance: path.length - motion.distance }
      },
    },
  ] as const
}
