import {
  canDepart,
  firstDepartureClock,
  finishesEveningWalk,
  startOfMorningWalks,
} from '../attendance'
import { hourOfDay, simulationStartHour } from '../teaching-day'
import { throughPassengers, travelsToday } from './shuttle-demand'
import { doorTravel, shuttleDwell } from './shuttle-stop'
import {
  pace,
  stride,
  type BusActor,
  type Trip,
  type RiderPose,
  type ScheduledPose,
  type RestPose,
  type WalkPose,
} from './shuttle-journey'
import type { PassingStep } from './pedestrian-passing'
import type { Heading, RoadPose } from './traffic-types'

export { shuttlePassengers } from './shuttle-journey'

export interface Rider {
  actor: {
    id: string
    worldSeed?: string | null
    shuttleTrip: Trip
    clearSidewalk?(x: number, y: number): boolean
    pose(time: number): ScheduledPose
  }
  pose: RiderPose
  passengerReady?: boolean
  tripCycle?: number
  partySize?: number
}

interface Bus {
  actor: BusActor
  pose: RoadPose & {
    atStop?: number
    atStopNumber?: number | null
    waiting?: boolean
    inbound?: boolean
  }
  clock: number
  offDuty?: boolean
}

interface PlatformTraffic {
  pass?(p: WalkPose, to: number, dt: number): PassingStep | null
  clear(p: WalkPose): boolean
  canBoard(): boolean
  besideStoppedVehicle(p: WalkPose): boolean
  approaching?(p: Heading): boolean
}

function walkStep(
  p: WalkPose,
  dt: number,
  clear: PlatformTraffic['clear'],
  besideVehicle: PlatformTraffic['besideStoppedVehicle'],
  pass: PlatformTraffic['pass'],
): WalkPose {
  const { route, activity } = p
  const along = Math.min(route.length, p.distance + dt * pace)

  const side = p.lateral ?? 0,
    sideways = dt * 0.85

  const passing = activity !== 'alighting'

  const direction = p.passingSide || Math.sign(side) || 1

  const toEitherSide = [
    side + direction * sideways,
    side - direction * sideways,
  ]

  const offsets = passing
    ? [
        Math.sign(side) * Math.max(0, Math.abs(side) - sideways),
        side,
        ...toEitherSide,
      ]
    : [0]

  function tryStep(step: WalkPose, lateral: number, navigate = false) {
    const d = step.distance

    if (d === p.distance && lateral === side) return null

    const margin =
      // The campus boundary is a line, unlike the narrow bus door.
      // Passengers can leave side by side without converging on one point.
      activity === 'fromShuttle'
        ? Math.max(0.95, route.length - d)
        : activity === 'boardingShuttle'
          ? route.length - d
          : Math.min(d, route.length - d)

    if (Math.abs(lateral) > margin) return null

    const x = step.x - lateral * Math.sin(step.h)
    const y = step.y + lateral * Math.cos(step.h)

    const dx = x - p.x,
      dy = y - p.y

    const candidate = {
      ...step,
      x,
      y,
      lateral,
      h: navigate && (dx || dy) ? Math.atan2(dy, dx) : step.h,
    }

    // A shoulder-width sidestep clears a person. A stopped bus needs more room.
    if (
      Math.abs(lateral) > Math.max(1.4, Math.abs(side)) &&
      !besideVehicle(candidate)
    )
      return null
    if (!clear(candidate)) return null

    return {
      ...candidate,
      passingSide: d === p.distance ? Math.sign(lateral - side) : undefined,
      speed: dt ? Math.hypot(dx, dy) / dt : 0,
    }
  }

  // Door ramps keep their boarding order and exact threshold. On public
  // pavement, try the shared crowd velocity before contact recovery.
  const sampled =
    (activity === 'toShuttle' || activity === 'fromShuttle') &&
    pass?.(p, along, dt)

  if (sampled) {
    const next = tryStep(
      stride(route, sampled.distance, activity),
      sampled.lateral,
      true,
    )

    if (next) return next
  }

  for (const d of [along, p.distance]) {
    const step = stride(route, d, activity)

    for (const lateral of d === p.distance && passing
      ? toEitherSide
      : offsets) {
      const next = tryStep(step, lateral)

      if (next) return next
    }
  }

  return { ...p, speed: 0 }
}

// Before the first coach is admitted at the gate, riders can already be
// walking to their kerb. The coach clock is parked during this interval.
function approachBeforeDispatch(t: Rider, bus: Bus, civil?: number) {
  const trip = t.actor.shuttleTrip

  if (
    !bus.offDuty ||
    !bus.actor.lineNumber ||
    !trip.approach ||
    trip.road !== bus.actor.path ||
    bus.clock !== bus.actor.entryClock ||
    civil == null ||
    !Number.isFinite(civil)
  )
    return null

  const hour = hourOfDay(civil)
  const clock = (hour - simulationStartHour) * 15

  if (
    hour < startOfMorningWalks ||
    (clock >= firstDepartureClock(bus.actor, civil) &&
      !canDepart(bus.actor, civil, bus.pose))
  )
    return null

  const p = t.actor.pose(Math.min(clock, bus.clock))

  return p.activity === 'toShuttle' || p.activity === 'waiting' ? p : null
}

// The timetable supplies the initial scene and arrivals from outside the
// plate. Once on foot, a passenger has their own clock and can miss a bus.
export function movePassenger(
  t: Rider,
  bus: Bus,
  dt: number,
  civil: number | undefined,
  { clear, canBoard, besideStoppedVehicle, approaching, pass }: PlatformTraffic,
): RiderPose {
  const trip = t.actor.shuttleTrip

  const takingTrip = (cycle: number) =>
    !trip.optional ||
    travelsToday(
      civil ?? simulationStartHour,
      t.actor.id,
      cycle,
      t.actor.worldSeed,
    )

  const doorClock = bus.pose.atStop

  const parked =
    doorClock != null &&
    bus.pose.waiting &&
    bus.pose.road === trip.road &&
    !bus.pose.hidden &&
    doorClock <= shuttleDwell - doorTravel

  function admitParty(cycle: number) {
    if (!trip.origin && !trip.destination && bus.actor.lineNumber) {
      t.partySize = throughPassengers(
        civil ?? simulationStartHour,
        bus.actor.id,
        cycle,
        Boolean(bus.pose.inbound),
        bus.actor.worldSeed,
      )
    }
  }

  const riding = (): RestPose => ({
    ...bus.pose,
    ...trip.rideTarget,
    activity: 'riding',
    route: null,
    hidden: true,
    carrier: bus.actor.id,
    partySize: t.partySize,
  })

  const gone = (): RestPose => ({
    ...t.pose,
    activity: 'offDuty',
    route: null,
    speed: 0,
    hidden: true,
    carrier: null,
  })

  const early = approachBeforeDispatch(t, bus, civil)

  const arrivesInTime = (p: ScheduledPose) =>
    civil == null ||
    !Number.isFinite(civil) ||
    p.secondsToDestination == null ||
    finishesEveningWalk(civil, p.secondsToDestination)

  if (!t.passengerReady) {
    const scheduled = early ?? t.actor.pose(bus.clock)

    t.passengerReady = true

    // The gate has not admitted this trip yet. Its passengers still belong to
    // the first departure even when playback begins before opening time.
    const outside =
      (bus.offDuty && !early) ||
      (scheduled.carrier && bus.pose.hidden) ||
      (scheduled.activity === 'toShuttle' &&
        scheduled.canStartAtGate &&
        !arrivesInTime(scheduled))

    t.tripCycle = outside ? undefined : scheduled.cycle

    if (outside || !takingTrip(scheduled.cycle)) return gone()
    if (scheduled.carrier) {
      admitParty(scheduled.cycle)

      return { ...scheduled, ...riding() }
    }

    return scheduled
  }

  const p = t.pose

  if (p.activity === 'offDuty') {
    const scheduled = early ?? t.actor.pose(bus.clock)

    if ((bus.offDuty && !early) || scheduled.cycle === t.tripCycle) return p
    if (scheduled.activity === 'offDuty') return p
    if (
      trip.approach &&
      !early &&
      (!scheduled.canStartAtGate || !arrivesInTime(scheduled))
    )
      return p
    // A gate can clear the timetable before its crossing clears the chassis.
    if (
      !trip.approach &&
      (!scheduled.carrier || bus.pose.hidden || bus.pose.road !== trip.road)
    )
      return p

    t.tripCycle = scheduled.cycle
    if (!takingTrip(scheduled.cycle)) return p
    if (trip.approach) return stride(trip.approach, 0, 'toShuttle')

    admitParty(scheduled.cycle)

    return riding()
  }
  if (p.carrier) {
    if (bus.pose.hidden || bus.pose.road !== trip.road) return gone()
    if (
      parked &&
      trip.destination &&
      bus.pose.atStopNumber === trip.destination.number &&
      doorClock >= doorTravel
    ) {
      const ramp = trip.destination.route
      const door = stride(ramp, 0, 'alighting')

      const exitWalk = trip.exitWalk ?? trip.destination.footway
      const kerb = exitWalk.at(0)

      const narrow =
        approaching &&
        t.actor.clearSidewalk &&
        !t.actor.clearSidewalk(
          kerb.x - 0.85 * Math.sin(bus.pose.h),
          kerb.y + 0.85 * Math.cos(bus.pose.h),
        )

      // A coach beside a wall leaves a single-file passage. Someone already
      // approaching the door can clear it while the alighter is still aboard.
      if (
        narrow &&
        [0.7, 1.4, 2.1, 2.8].some((d) =>
          approaching(exitWalk.at(Math.min(d, exitWalk.length))),
        )
      )
        return riding()

      // A person on the landing needs room to turn onto the pavement before
      // the next passenger steps out behind them.
      if (
        clear(door) &&
        [0.5, 1].every((f) => clear(stride(ramp, ramp.length * f, 'alighting')))
      )
        return door
    }

    return riding()
  }
  if (
    bus.offDuty &&
    !early &&
    trip.origin &&
    (p.activity === 'waiting' || p.activity === 'toShuttle')
  ) {
    const length = (trip.approach ?? trip.origin.footway).length
    const route = trip.origin.gateWalk
    const distance = p.route ? length - p.distance : 0

    return {
      ...stride(route, distance, 'fromShuttle'),
      x: p.x,
      y: p.y,
      lateral: -(p.lateral ?? 0),
      speed: 0,
    }
  }
  if (p.activity === 'waiting') {
    if (
      parked &&
      trip.origin &&
      bus.pose.atStopNumber === trip.origin.number &&
      doorClock >= 3 &&
      canBoard()
    ) {
      const entry = trip.origin.route

      if (
        [0.5, 1].every((f) =>
          clear(stride(entry, entry.length * f, 'boardingShuttle')),
        )
      )
        return stride(entry, 0, 'boardingShuttle')
    }

    return p
  }

  if (!p.route) return gone()

  const next = walkStep(p, dt, clear, besideStoppedVehicle, pass)

  if (next.distance < p.route.length) return next
  if (p.activity === 'toShuttle' && trip.origin)
    return {
      ...trip.origin.route.at(0),
      ...trip.rideTarget,
      activity: 'waiting',
      speed: 0,
      route: null,
    }
  if (p.activity === 'boardingShuttle') return riding()
  if (p.activity === 'alighting' && trip.exitWalk)
    return stride(trip.exitWalk, 0, 'fromShuttle')

  return gone()
}
