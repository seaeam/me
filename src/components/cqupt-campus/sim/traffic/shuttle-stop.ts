import type { Heading, TrafficPoint, ShuttleStation } from './traffic-types'

interface StationPose {
  atStopNumber?: number | null
  nextStopNumber?: number | null
  roadAlong?: number
  nextStopAlong?: number | null
  atStation?: ShuttleStation | null
  nextStation?: ShuttleStation | null
}

// Metres from the midpoint of the Yard bus, positive towards its nose.
export const doorAlong = { front: 4.05, rear: -0.35 }

export const doorTravel = 0.45

export const shuttleDwell = 7

// Yard's Metrobus marks its berth through boarding; its delivery truck
// points to the next bay while freight is being handled.
export function serviceMarker(kind: string, pose?: StationPose | null) {
  if (!pose || (kind !== 'shuttle' && kind !== 'van')) return null

  const atStop = kind === 'shuttle' && Boolean(pose.atStopNumber)

  return {
    atStop,
    along: atStop ? pose.roadAlong : pose.nextStopAlong,
    number: atStop ? pose.atStopNumber : pose.nextStopNumber,
    station: atStop ? pose.atStation : pose.nextStation,
  }
}

export function stepHeight(activity: string, distance: number, length: number) {
  if (activity === 'boardingShuttle') distance = length - distance
  else if (activity !== 'alighting') return 0

  return Math.max(0, 0.55 - 0.8 * Math.max(0, distance))
}

export function doorOpening(atStop?: number | null) {
  return atStop == null
    ? 0
    : Math.max(
        0,
        Math.min(1, atStop / doorTravel, (shuttleDwell - atStop) / doorTravel),
      )
}

export function atOpenDoor(
  bus: Heading & { waiting?: boolean; atStop?: number },
  person: TrafficPoint & { activity?: string | null },
) {
  const board = person.activity === 'boardingShuttle'

  if (
    (!board && person.activity !== 'alighting') ||
    !bus.waiting ||
    doorOpening(bus.atStop) < 1
  )
    return false

  const dx = person.x - bus.x,
    dy = person.y - bus.y

  const along = dx * Math.cos(bus.h) + dy * Math.sin(bus.h)
  const right = dy * Math.cos(bus.h) - dx * Math.sin(bus.h)

  return (
    right >= 1.12 &&
    Math.abs(along - (board ? doorAlong.front : doorAlong.rear)) < 0.65
  )
}
