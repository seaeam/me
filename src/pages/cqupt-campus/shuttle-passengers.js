import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import {
  canDepart,
  firstDepartureClock,
  finishesEveningWalk,
  startOfMorningWalks,
} from './attendance'
import { hourOfDay, simulationStartHour } from './teaching-day'
import { roadSide } from './road-side'
import { throughPassengers, travelsToday } from './shuttle-demand'
import { campusExit } from './road-network'
import { serviceStopName } from './landmarks'
import { doorAlong, doorTravel, shuttleDwell, stepHeight } from './shuttle-stop'

const pace = 1.3
const xy = ({ x, y }) => [x, y]

function section(path, from, to) {
  const direction = Math.sign(to - from)

  return {
    length: Math.abs(to - from),
    at(d) {
      const p = path.at(from + direction * d)

      return { ...p, h: direction > 0 ? p.h : p.h + Math.PI }
    },
  }
}

function platform(
  run,
  pavement,
  stop,
  front,
  boundary,
  monuments,
  second = false,
) {
  const p = run.road.at(stop.along)
  const ahead = front ? doorAlong.front : doorAlong.rear

  const c = Math.cos(p.h),
    s = Math.sin(p.h)

  const door = [p.x + ahead * c - 1.2 * s, p.y + ahead * s + 1.2 * c]
  const atDoor = pavement.distanceAt(stop.along + ahead)
  const kerb = xy(pavement.at(atDoor))

  // The same pavement can meet one gate at both ends of a bus circuit.
  const gate = atDoor < pavement.length - atDoor ? 0 : pavement.length
  const along = second ? atDoor + Math.sign(gate - atDoor) * 1.35 : atDoor

  const route = new Path(
    second
      ? [xy(pavement.at(along)), kerb, door]
      : front
        ? [kerb, door]
        : [door, kerb],
    0.15,
  )

  const gateWalk = section(pavement, along, gate)

  gateWalk.target = campusExit(gateWalk, boundary, monuments)

  const footway = front ? section(pavement, gate, along) : gateWalk

  if (front) {
    footway.target = {
      destination: serviceStopName('shuttle', stop.number, 'zh', stop.station),
      destinationEnglish: serviceStopName(
        'shuttle',
        stop.number,
        'en',
        stop.station,
      ),
    }
  }

  return {
    footway,
    gateWalk,
    route,
    second,
    arrival: stop.arrival,
    number: stop.number,
  }
}

function stride(route, distance, activity) {
  return {
    ...route.at(distance),
    ...route.target,
    distance,
    route,
    speed: pace,
    activity,
    altitude: stepHeight(activity, distance, route.length),
  }
}

function walkStep(p, dt, clear, besideVehicle) {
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

  for (const d of [along, p.distance]) {
    const step = stride(route, d, activity)

    // If both the forward step and the current flank are blocked, keep
    // sidestepping in the free direction, including back across the centre.
    const inPlace = d === p.distance

    for (const lateral of inPlace && passing ? toEitherSide : offsets) {
      if (inPlace && lateral === side) continue

      const margin =
        activity === 'boardingShuttle' || activity === 'fromShuttle'
          ? route.length - d
          : Math.min(d, route.length - d)

      if (Math.abs(lateral) > margin) continue

      const x = step.x - lateral * Math.sin(step.h)
      const y = step.y + lateral * Math.cos(step.h)
      const candidate = { ...step, x, y, lateral }

      // A shoulder-width sidestep clears a person. Along a stopped vehicle
      // keep walking around its actual body until the forward step is free.
      if (
        Math.abs(lateral) > Math.max(1.4, Math.abs(side)) &&
        !besideVehicle(candidate)
      )
        continue
      if (clear(candidate))
        return {
          ...candidate,
          passingSide: inPlace ? Math.sign(lateral - side) : undefined,
          speed: dt ? Math.hypot(x - p.x, y - p.y) / dt : 0,
        }
    }
  }

  return { ...p, speed: 0 }
}

function passenger(run, origin, destination, period, bus, shift) {
  const legs = []

  const off = {
    ...run.road.at(0),
    hidden: true,
    speed: 0,
    route: null,
    activity: 'offDuty',
  }

  const approach = origin?.footway
  const exitWalk = destination?.footway

  function walk(start, route, activity) {
    const end = start + route.length / pace

    legs.push({
      start,
      end,
      at(t) {
        const distance = Math.min(route.length, Math.max(0, t - start) * pace)

        return stride(route, distance, activity)
      },
    })

    return end
  }

  let aboard = run.start

  if (origin) {
    const board = origin.arrival + (origin.second ? 4.6 : 3)
    const queue = origin.arrival - (origin.second ? 2 : 3)

    const waiting = {
      ...origin.route.at(0),
      speed: 0,
      route: null,
      activity: 'waiting',
    }

    walk(queue - approach.length / pace, approach, 'toShuttle')
    legs.push({ start: queue, end: board, at: () => waiting })
    aboard = walk(board, origin.route, 'boardingShuttle')
  }

  const leave = destination ? destination.arrival + doorTravel : run.end

  legs.push({
    start: aboard,
    end: leave,
    at(t) {
      return {
        ...bus.pose(t - shift),
        hidden: true,
        carrier: bus.id,
        route: null,
        activity: 'riding',
      }
    },
  })
  if (destination) {
    const exit = walk(leave, destination.route, 'alighting')

    walk(exit, exitWalk, 'fromShuttle')
  }

  const start = legs[0].start
  const finish = legs.at(-1).end
  const duration = finish - start
  const repeat = Math.ceil((duration + 1) / period) * period

  const latestWalkStart = origin
    ? origin.arrival +
      shuttleDwell -
      doorTravel -
      (approach.length + origin.route.length) / pace
    : -Infinity

  function pose(time) {
    const cycle = Math.floor((time + shift - start) / repeat)
    const t = time + shift - cycle * repeat
    const leg = legs.find((leg) => t < leg.end)

    return {
      ...(leg ? leg.at(t) : off),
      cycle,
      canStartAtGate: t <= latestWalkStart,
      secondsToDestination: Math.max(0, finish - t),
    }
  }

  return { pose, road: run.road, origin, destination, approach, exitWalk }
}

// Each traveller walks in or out through a real end of the mapped road.
// Longer walks can span several departures before the next journey starts.
export function shuttlePassengers(
  service,
  bus,
  shift,
  walkable,
  boundary,
  monuments,
) {
  const people = []

  for (const run of service.runs) {
    if (!run.stops.length) continue

    const pavement = roadSide(run.road, 3.1, 0, run.road.length, walkable)

    // Riders at successive stops have overlapping trips on the same coach.
    const span = run.stops.length > 2 ? 2 : 1

    function add(on, off, second = false) {
      const origin =
        on && platform(run, pavement, on, true, boundary, monuments, second)

      const destination =
        off && platform(run, pavement, off, false, boundary, monuments)

      const trip = passenger(
        run,
        origin,
        destination,
        service.period,
        bus,
        shift,
      )

      people.push(trip)

      return trip
    }

    for (let i = -span; i < run.stops.length; i++)
      add(run.stops[i], run.stops[i + span])

    if (bus.lineNumber) {
      // Riders who boarded and will alight off-map share one through-trip
      // record. Each rider using a visible stop has a separate walking route.
      add(undefined, undefined)
      add(undefined, run.stops.at(-1))
      add(run.stops[0], undefined, true)
      for (let i = 1; i < run.stops.length - 1; i++)
        add(run.stops[i], run.stops[i + 1], true).optional = true
    }
  }

  return people
}

// Before the first coach is admitted at the gate, riders can already be
// walking to their kerb. The coach clock is parked during this interval.
function approachBeforeDispatch(t, bus, civil) {
  const trip = t.actor.shuttleTrip

  if (
    !bus.offDuty ||
    !bus.actor.lineNumber ||
    !trip.approach ||
    trip.road !== bus.actor.path ||
    bus.clock !== bus.actor.entryClock ||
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
  t,
  bus,
  dt,
  civil,
  { clear, canBoard, besideStoppedVehicle, approaching },
) {
  const trip = t.actor.shuttleTrip

  const takingTrip = (cycle) =>
    !trip.optional ||
    travelsToday(
      civil ?? simulationStartHour,
      t.actor.id,
      cycle,
      t.actor.worldSeed,
    )

  const parked =
    bus.pose.waiting &&
    bus.pose.road === trip.road &&
    !bus.pose.hidden &&
    bus.pose.atStop <= shuttleDwell - doorTravel

  function admitParty(cycle) {
    if (!trip.origin && !trip.destination && bus.actor.lineNumber) {
      t.partySize = throughPassengers(
        civil ?? simulationStartHour,
        bus.actor.id,
        cycle,
        bus.pose.inbound,
        bus.actor.worldSeed,
      )
    }
  }

  const riding = () => ({
    ...bus.pose,
    activity: 'riding',
    route: null,
    hidden: true,
    carrier: bus.actor.id,
    partySize: t.partySize,
  })

  const gone = () => ({
    ...t.pose,
    activity: 'offDuty',
    route: null,
    speed: 0,
    hidden: true,
    carrier: null,
  })

  const early = approachBeforeDispatch(t, bus, civil)

  const arrivesInTime = (p) =>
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
      bus.pose.atStop >= doorTravel
    ) {
      const ramp = trip.destination.route
      const door = stride(ramp, 0, 'alighting')

      const kerb = trip.exitWalk.at(0)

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
          approaching(trip.exitWalk.at(Math.min(d, trip.exitWalk.length))),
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
    (p.activity === 'waiting' || p.activity === 'toShuttle')
  ) {
    const length = trip.approach.length
    const route = trip.origin.gateWalk
    const distance = p.activity === 'waiting' ? 0 : length - p.distance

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
      bus.pose.atStopNumber === trip.origin.number &&
      bus.pose.atStop >= 3 &&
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

  const next = walkStep(p, dt, clear, besideStoppedVehicle)

  if (next.distance < p.route.length) return next
  if (p.activity === 'toShuttle')
    return {
      ...trip.origin.route.at(0),
      activity: 'waiting',
      speed: 0,
      route: null,
    }
  if (p.activity === 'boardingShuttle') return riding()
  if (p.activity === 'alighting') return stride(trip.exitWalk, 0, 'fromShuttle')

  return gone()
}
