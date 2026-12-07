import { drivingProfile } from './driving-profile'
import type { Road } from './traffic-types'

// Ride the two sides of the street between marked bicycle parking areas.
// Each stop belongs to a frontage and has its own deceleration and dwell.
export function localCycling(circuit: Road) {
  const stations = circuit.stations

  if (stations?.length !== 2) return null

  const rest = 8

  const legs = stations.map((from, i) => {
    const to = stations[1 - i]
    const length = (to.along - from.along + circuit.length) % circuit.length
    const path = { length, at: (d: number) => circuit.at(from.along + d) }
    const profile = drivingProfile(path, 3.8, true, true)

    return { profile, from, to, duration: rest + profile.duration }
  })

  const period = legs[0].duration + legs[1].duration

  return (time: number) => {
    const elapsed = time % period
    const inbound = elapsed >= legs[0].duration
    const { profile, from, to } = legs[Number(inbound)]
    const local = elapsed - (inbound ? legs[0].duration : 0)
    const waiting = local < rest
    const motion = profile.at(Math.max(0, local - rest))
    const distance = (from.along + motion.distance) % circuit.length

    return {
      ...circuit.at(distance),
      route: circuit,
      speed: waiting ? 0 : motion.speed,
      distance,
      secondsToDestination: rest + profile.duration - local,
      waiting,
      activity: waiting ? 'parkedCycle' : 'cycling',
      destination: to.station!.name,
      destinationEnglish: to.station!.english,
      destinationAlong: to.along,
      venue: waiting ? from.station!.name : null,
      venueEnglish: waiting ? from.station!.english : undefined,
    }
  }
}
