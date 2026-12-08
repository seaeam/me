import type {
  CampusActor,
  CampusPose,
  Traveller,
} from '@/components/cqupt-campus/sim/traffic/actor-types'
import type { Trip } from '@/components/cqupt-campus/sim/traffic/shuttle-journey'

export const actorLabels = {
  name: 'Test traveller',
  english: 'Test traveller',
  mobile: true,
}

const standing = { x: 0, y: 0, h: 0, speed: 0 }

export function tripFixture(overrides: Partial<Trip> = {}): Trip {
  return {
    road: { length: 1, at: (x) => ({ x, y: 0, h: 0 }) },
    rideTarget: { destination: 'Shuttle stop' },
    pose: () => ({
      ...standing,
      activity: 'offDuty',
      route: null,
      cycle: 0,
      canStartAtGate: false,
      secondsToDestination: 0,
    }),
    ...overrides,
  }
}

type TravellerOptions = Partial<Omit<Traveller, 'actor' | 'pose'>> & {
  actor: Partial<CampusActor>
  pose?: Partial<CampusPose>
}

export function travellerFixture({
  actor,
  pose,
  ...state
}: TravellerOptions): Traveller {
  const sample = actor.pose ?? (() => ({ ...standing, ...pose }))

  return {
    waited: 0,
    clock: 0,
    offset: [0, 0],
    size: [0.31, 0.31],
    ...state,
    actor: {
      ...actorLabels,
      id: actor.kind ?? 'traveller',
      kind: 'student',
      ...actor,
      pose: sample,
    },
    pose: pose ? { ...standing, ...pose } : sample(state.clock ?? 0),
  }
}
