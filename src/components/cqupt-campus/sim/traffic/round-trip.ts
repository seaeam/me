import type { Heading, TrafficPath } from './traffic-types'

interface Motion {
  speed: number
  distance: number
  chairHeading?: number
  bend?: number
}

interface Profile {
  duration: number
  at(seconds: number): Motion
}

interface JourneyPose extends Heading {
  distance: number
  returning: boolean
  waiting: boolean
  atStop: number
  lap: number
  speed: number
  bend?: number
}

// A path and both speed profiles belong to one traveller for its lifetime.
// The sampled pose is fresh; crossing predictions retain several at once.
export function roundTrip(
  path: TrafficPath,
  speed: number,
  dwell: number,
  profiles?: readonly [Profile, Profile] | null,
) {
  const length = path.length
  const outbound = (profiles?.[0].duration ?? length / speed) + dwell
  const inbound = (profiles?.[1].duration ?? length / speed) + dwell
  const period = outbound + inbound

  return (time: number): JourneyPose => {
    const t = time % period
    const returning = t >= outbound
    const local = returning ? t - outbound : t
    const waiting = local < dwell
    const running = Math.max(0, local - dwell)
    const motion = profiles?.[returning ? 1 : 0].at(running)
    const distance = motion?.distance ?? running * speed
    const along = returning ? length - distance : distance
    const point = path.at(along)

    const result: JourneyPose = {
      x: point.x,
      y: point.y,
      distance: along,
      h: motion?.chairHeading ?? point.h + (returning ? Math.PI : 0),
      returning,
      waiting,
      atStop: local,
      lap: Math.floor(time / period),
      speed: waiting ? 0 : (motion?.speed ?? speed),
    }

    if (motion?.bend != null) result.bend = motion.bend

    return result
  }
}
