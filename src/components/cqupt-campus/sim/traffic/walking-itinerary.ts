import { dailySample } from '../../kernel/daily-variation'
import type { CampusPose } from './actor-types'
import type { TrafficPath } from './traffic-types'
import { roundTrip } from './round-trip'

interface Outing {
  walk: TrafficPath
  destination?: string
}

// Every option starts on the same forecourt. Draw the next outing only
// after the return leg, so predictions and the route guide agree at a turn.
export function walkingItinerary(
  home: string | undefined,
  options: Outing[],
  id: string,
  seed: string,
  phase: number,
) {
  function outing(lap: number, start: number) {
    const draw = (key: string) => dailySample(lap, id, key, seed)

    const option =
      options[lap ? Math.floor(draw('outing') * options.length) : 0]

    const speed = 1.18 + 0.62 * draw('walking speed')
    const dwell = 0.8 + 3.4 * draw('visit length')
    const duration = dwell + option.walk.length / speed

    return {
      start,
      end: start + 2 * duration,
      duration,
      option,
      lap,
      sample: roundTrip(option.walk, speed, dwell),
    }
  }

  const first = outing(0, 0)
  const offset = phase * first.end
  let current = first
  let previous: typeof first | undefined

  function pose(time: number): CampusPose {
    const clock = time + offset

    if (clock < current.start) {
      current = previous && clock >= previous.start ? previous : first
      previous = undefined
    }

    while (clock >= current.end) {
      previous = current
      current = outing(current.lap + 1, current.end)
    }

    const { option, lap, duration } = current
    const p = current.sample(clock - current.start)

    return {
      ...p,
      lap,
      route: option.walk,
      activity: p.waiting ? 'arrived' : 'walking',
      secondsToDestination: duration - p.atStop,
      venue: p.waiting ? (p.returning ? option.destination : home) : null,
      destination: p.waiting ? null : p.returning ? home : option.destination,
    }
  }

  return { pose, entryClock: first.end - offset }
}
