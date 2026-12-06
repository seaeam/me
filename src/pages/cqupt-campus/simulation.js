import { yardText } from '../post/components/factory-yard/i18n'
import {
  compass,
  kmh,
} from '../post/components/factory-yard/vendor/yard/kernel/road-readout'
import { visitPose } from './visits'
import { campusWalks } from './outdoor-walk'
import { venueStopover } from './venue-stopover'
import { pedestrianCrossings } from './pedestrian-crossings'
import { squareObstacles } from './spring-square-layout'
import { entranceJourney } from './entrance-walk'
import { clearRuns, walkingClearance } from './clearance'
import { campusDrives, campusExit } from './road-network'
import { roadCars, roadCircuit, throughService } from './motor-traffic'
import { drivingProfile } from './driving-profile'
import { shuttlePassengers } from './shuttle-passengers'
import { shuttleRoads } from './shuttle-lines'
import { doorTravel, shuttleDwell } from './shuttle-stop'
import { serviceStopName } from './landmarks'
import { shuttleOpens } from './attendance'
import { floorUse } from './venues'
import { campusDayType, simulationStartHour } from './teaching-day'
import { campusSun } from './campus-sun'
import { shelterWalk } from './shelter-walk'
import { swimPractice } from './swimming'
import { showerWindow } from './sport-session'
import { stadiumLayout } from './athletics'
import { halfCourtGame } from './court'
import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'

export function campusDay(reducedMotion = false) {
  let shift = 0
  let target = 0
  let date = 0
  let sun = campusSun(date)

  return {
    elapsed: 0,
    paused: false,
    get shifting() {
      return shift < target
    },
    tick(seconds) {
      shift = Math.min(target, shift + seconds * 5)
      if (!this.paused) this.elapsed += seconds

      const nextDate = Math.floor(this.civilHours() / 24)

      if (nextDate !== date) {
        date = nextDate
        sun = campusSun(date)
      }
    },
    toggle() {
      this.paused = !this.paused
    },
    skip(instant = reducedMotion) {
      target += 6
      if (instant) {
        shift = target
        this.tick(0)
      }
    },
    cycleDay() {
      // Representative dates from the start of the scene: Friday Dec 4,
      // Saturday Dec 5, and the Friday New Year's Day holiday.
      const type = campusDayType(this.civilHours())
      const offset = { workday: 1, weekend: 28, holiday: 0 }[type]

      shift += 24 * (offset - Math.floor(this.civilHours() / 24))
      target = shift
      this.tick(0)
    },
    civilHours() {
      return simulationStartHour + this.elapsed / 15 + shift
    },
    hour() {
      return this.civilHours() % 24
    },
    darkness() {
      return sun.darkness(this.hour())
    },
    nightIndex() {
      return Math.floor((this.civilHours() - 12) / 24)
    },
    weather() {
      // Fictional local weather, timed on simulation seconds so pause freezes it.
      const cycle = Math.floor(this.elapsed / 360)
      const { start, end } = showerWindow(this.elapsed)

      const rain = Math.max(
        0,
        Math.min(1, (this.elapsed - start) / 8, (end - this.elapsed) / 8),
      )

      const hour = this.hour()

      const fog =
        cycle % 3 === 0
          ? Math.max(0, 1 - Math.abs(hour - sun.sunrise) / 1.3)
          : 0

      return {
        rain,
        fog,
        shade: Math.max(this.darkness(), rain * 0.32 + fog * 0.15),
        word:
          rain > 0.7 ? 'rain' : rain > 0.2 ? 'showers' : fog > 0.2 ? 'fog' : '',
      }
    },
    clock() {
      const minutes = Math.floor(this.hour() * 60)

      return [Math.floor(minutes / 60), minutes % 60]
        .map((n) => String(n).padStart(2, '0'))
        .join(':')
    },
  }
}

export function shuttleSelection() {
  let passenger = null
  let carrier

  return {
    select(item) {
      passenger = item?.place.kind === 'rider' ? item : null
      carrier = passenger?.pose?.carrier
    },
    update(items) {
      if (!passenger || carrier === passenger.pose?.carrier) return null

      carrier = passenger.pose?.carrier

      return carrier
        ? (items.find((o) => o.place.id === carrier) ?? null)
        : passenger
    },
  }
}

function journey(path, time, speed, dwell, profiles) {
  const outbound = (profiles?.[0].duration ?? path.length / speed) + dwell
  const inbound = (profiles?.[1].duration ?? path.length / speed) + dwell
  const period = outbound + inbound
  const t = time % period
  const returning = t >= outbound
  const local = returning ? t - outbound : t
  const waiting = local < dwell
  const running = Math.max(0, local - dwell)
  const motion = profiles?.[Number(returning)].at(running)
  const distance = motion?.distance ?? running * speed
  const along = returning ? path.length - distance : distance
  const p = path.at(along)

  return {
    ...p,
    distance: along,
    ...(motion?.bend != null && { bend: motion.bend }),
    h: motion?.chairHeading ?? p.h + (returning ? Math.PI : 0),
    returning,
    waiting,
    atStop: local,
    lap: Math.floor(time / period),
    speed: waiting ? 0 : (motion?.speed ?? speed),
  }
}

function route(points) {
  return new Path(points, 1.2)
}

const actors = {
  player: ['篮球队员', 'Basketball player'],
  ball: ['篮球', 'Basketball'],
  shuttle: ['校车', 'Shuttle'],
  rider: ['乘客', 'Passenger'],
  van: ['配送车', 'Delivery van'],
  car: ['小汽车', 'Car'],
  cycle: ['骑行者', 'Cyclist'],
  student: ['学生', 'Student'],
  runner: ['跑步者', 'Runner'],
  swimmer: ['游泳学生', 'Student swimmer'],
}

const activityNames = {
  shopOpen: ['营业中', 'Open for shopping'],
  lobbyWait: ['门厅等候', 'Waiting in the lobby'],
  ascending: ['上楼', 'Going upstairs'],
  descending: ['下楼', 'Going downstairs'],
  upSteps: ['上台阶', 'Walking up steps'],
  downSteps: ['下台阶', 'Walking down steps'],
  dribbling: ['运球', 'Dribbling'],
  passing: ['传球', 'Pass in flight'],
  shooting: ['投篮', 'Shot in the air'],
  basket: ['投中 · 回球', 'Scored · retrieving ball'],
  rebound: ['篮板球', 'Rebound'],
  offball: ['跑位接应', 'Moving off the ball'],
  yielding: ['让行', 'Giving way'],
  queued: ['排队等候', 'Waiting in traffic'],
  givingWay: ['倒车让行', 'Reversing to give way'],
  reverseWait: ['倒车让行中 · 停等', 'Stopped while reversing'],
  dorm: ['寝室自习', 'Studying in residence'],
  home: ['在家休息', 'At home'],
  hotel: ['休息', 'Resting'],
  lab: ['实验学习', 'At the workbench'],
  office: ['办公', 'At work'],
  clinic: ['候诊', 'In the waiting room'],
  gym: ['场边休息', 'Resting on the sidelines'],
  training: ['训练中', 'Training'],
  presenting: ['作报告', 'Giving a talk'],
  teaching: ['授课', 'Teaching'],
  lessonPrep: ['课间备课', 'Preparing lessons'],
  inAudience: ['听报告', 'Listening to the talk'],
  rally: ['对打练习', 'Rally practice'],
  foyer: ['公共空间活动', 'In the common room'],
  enter: ['入场', 'Arriving'],
  leave: ['离场', 'Leaving'],
  closed: ['休息时段', 'Closed for the night'],
  closing: ['即将闭馆', 'Closing soon'],
  openingPrep: ['开放准备中', 'Preparing to open'],
  libraryPrep: ['准备开馆', 'Preparing to open'],
  shopPrep: ['营业准备中', 'Preparing the shop'],
  mealPrep: ['备餐中', 'Preparing meals'],
  servingMeal: ['窗口供餐', 'Serving meals'],
  cleaningCounter: ['收拾供餐台', 'Cleaning the counter'],
  sleeping: ['夜间休息', 'Asleep'],
  selfStudy: ['自习', 'Independent study'],
  bedtime: ['准备就寝', 'Getting ready for bed'],
  waking: ['起床', 'Getting up'],
  boarding: ['停靠上下客', 'At the stop'],
  offDuty: ['休息中', 'Off duty'],
  offCampus: ['已驶离校园', 'Off campus'],
  driving: ['行驶中', 'On the road'],
  waiting: ['候车', 'Waiting for the shuttle'],
  toShuttle: ['步行去校车站', 'Walking to the shuttle stop'],
  fromShuttle: ['离站步行', 'Walking from the shuttle stop'],
  boardingShuttle: ['步行上车', 'Boarding the shuttle'],
  riding: ['乘车中', 'On board'],
  alighting: ['下车步行', 'Leaving the shuttle'],
  delivering: ['卸货交接', 'Unloading'],
  loading: ['装车', 'Loading'],
  cycling: ['骑行', 'Cycling'],
  resting: ['休息', 'Resting'],
  arrived: ['已到达', 'Arrived'],
  running: ['绕场慢跑', 'Running a lap'],
  swimming: ['泳道往返游', 'Swimming laps'],
  walking: ['步行', 'Walking'],
  reading: ['阅读', 'Reading'],
  class: ['上课', 'In class'],
  break: ['换课', 'Changing classes'],
  shortBreak: ['课间休息', 'Short break'],
  midday: ['午休', 'Lunch break'],
  supper: ['晚餐时段', 'Dinner break'],
  packing: ['收拾器材', 'Packing up'],
  homebound: ['回宿舍', 'Walking home'],
  sheltering: ['在宿舍休息', 'Back at the residence'],
  backToCourt: ['返回运动场', 'Returning to the field'],
  carryingBall: ['抱球离场', 'Carrying the ball'],
  lunch: ['用餐', 'Having a meal'],
}

const serviceLabels = {
  reading: {
    open: ['开放阅览', 'Open for reading'],
    closing: ['即将闭馆', 'Library closing soon'],
    closed: ['已闭馆', 'Library closed'],
  },
  lunch: {
    open: ['供餐中', 'Serving meals'],
    closing: ['即将收餐', 'Meal service ending'],
    closed: ['暂停供餐', 'Meal service closed'],
  },
  shop: {
    closing: ['即将打烊', 'Shop closing soon'],
    closed: ['未营业', 'Shop closed'],
  },
}

export function selectionStatus(place, activity, lang, pose, floor) {
  const i = lang === 'en' ? 1 : 0

  if (place?.kind === 'building') {
    const kind = floorUse(place, floor)

    const state =
      activity === kind || activity === 'enter' || activity === 'leave'
        ? 'open'
        : activity

    const label = serviceLabels[kind]?.[state]

    if (label) return label[i]
  }
  if (pose?.atStopNumber) {
    const stop = serviceStopName(
      place?.kind,
      pose.atStopNumber,
      lang,
      pose.atStation,
    )

    if (place?.kind === 'shuttle' && activity === 'boarding') {
      let doors = ['上下客', 'Boarding and alighting']

      if (pose.atStop < doorTravel) doors = ['正在开门', 'Doors opening']
      else if (pose.atStop > shuttleDwell - doorTravel)
        doors = ['正在关门', 'Doors closing']

      return stop + ' · ' + doors[i]
    }
    if (
      place?.kind === 'van' &&
      (activity === 'loading' || activity === 'delivering')
    )
      return stop + ' · ' + activityNames[activity][i]
  }
  if (
    (activity === 'driving' || activity === 'cycling') &&
    Number.isFinite(pose?.speed) &&
    Number.isFinite(pose.h)
  ) {
    return yardText(
      pose.speed < 0.2 ? 'waiting' : compass(pose.h) + ' · ' + kmh(pose.speed),
      lang,
    )
  }
  if (activity === 'sheltering' && pose?.forecourt)
    return ['在宿舍楼前休息', 'Resting outside the residence'][i]
  if (activityNames[activity]) return activityNames[activity][i]
  if (place?.kind === 'sport') return ['运动场地', 'Sports ground'][i]
  if (place?.kind === 'plaza') return ['校园广场', 'Campus square'][i]
  if (place?.kind === 'monument') return ['校门', 'Campus gate'][i]

  return ''
}

export function makeTraffic({
  roads,
  fields,
  buildings,
  boundary,
  shuttleSections = [],
  plazas = [],
  studentSample,
  monuments = [],
  elevation = () => 0,
}) {
  const items = []
  const counts = {}

  function add(kind, path, pose) {
    const n = (counts[kind] ?? 0) + 1

    counts[kind] = n

    const [cn, en] = actors[kind]

    const actor = {
      kind,
      id: kind + '-' + n,
      name: cn + ' ' + n,
      english: en + ' ' + n,
      path,
      pose,
      mobile: true,
    }

    items.push(actor)

    return actor
  }

  const crossings = pedestrianCrossings(roads)

  const lines = roads
    .filter((r) => r.points.length >= 2)
    .map((r) => ({ use: r.use, path: route(crossings.footpathPoints(r)) }))
    .filter((r) => r.path.length >= 30)

  const clearSidewalk = walkingClearance([
    ...buildings,
    ...plazas.flatMap(squareObstacles),
  ])

  const drives = lines
    .filter((r) => ['residential', 'service', 'unclassified'].includes(r.use))
    .flatMap((r) =>
      clearRuns(r.path, buildings, 6.3, clearSidewalk).map((path) => ({
        ...r,
        path,
      })),
    )
    .sort((a, b) => b.path.length - a.path.length)

  const network = campusDrives(roads, buildings, boundary)

  const pairs = network.paths
    .flatMap((path, i) => (i % 2 ? [] : [[path, network.paths[i + 1]]]))
    .sort((a, b) => a[0].length - b[0].length)

  const localServices = drives
    .slice(0, 5)
    .map(({ path }, i) => ({ path, shuttle: i % 2 === 0 }))

  const vans = localServices.filter((s) => !s.shuttle)

  const services = []
  const returning = []
  const extraServices = []

  for (const [i, section] of shuttleSections.entries()) {
    const lanes = shuttleRoads(network, section)

    if (lanes) {
      const run = { shuttle: true, section, lanes }

      if (services.some((s) => s.section?.lineNumber === section.lineNumber)) {
        extraServices.push(run)
        if (!section.sharedGate)
          extraServices.push({ ...run, startsInbound: true })
      } else {
        services.push(run)
        returning.push({ ...run, startsInbound: true })
      }
    }
    if (vans[i]) services.push(vans[i])
  }

  services.push(...(shuttleSections.length ? returning : localServices))
  services.push(...extraServices)

  const nextDeparture = new Map()

  // Give the longest trips the first slots at shared gates so a queue at a
  // pedestrian crossing does not delay their entire return journey.
  const firstLeg = (run) => run.lanes[run.startsInbound ? 1 : 0].length

  const departures = services
    .filter((run) => run.section)
    .sort(
      (a, b) =>
        Number(b.section.sharedGate) - Number(a.section.sharedGate) ||
        firstLeg(b) - firstLeg(a),
    )

  for (const run of departures) {
    const { section } = run

    const gate = (
      run.startsInbound ? section.points.at(-1) : section.points[0]
    ).join(',')

    run.departure = Math.max(
      (section.lineNumber - 1) * 5,
      nextDeparture.get(gate) ?? 0,
    )
    nextDeparture.set(gate, run.departure + shuttleDwell + 3)
  }

  services.forEach((run, i) => {
    const { path, shuttle, section, lanes, startsInbound = false } = run
    const speed = shuttle ? 5.5 : 4
    const dwell = shuttle ? shuttleDwell : 12

    // The opening view is 10:00. Its shuttles have already left their gates.
    const shift = section
      ? (simulationStartHour - shuttleOpens) * 15 - run.departure
      : i * 11

    const time = (t) => t + shift

    const pair =
      lanes ?? (boundary && pairs.length ? pairs[(i * 2) % pairs.length] : null)

    const service = pair
      ? throughService(...pair, speed, dwell, startsInbound)
      : null

    const profiles = service
      ? null
      : [
          drivingProfile(path, speed),
          drivingProfile(
            { length: path.length, at: (d) => path.at(path.length - d) },
            speed,
          ),
        ]

    const startLane = pair ? pair[startsInbound ? 1 : 0] : path

    const bus = add(shuttle ? 'shuttle' : 'van', startLane, (t) => {
      const p = service
        ? service(time(t))
        : journey(path, time(t), speed, dwell, profiles)

      if (p.hidden) return { ...p, activity: 'offCampus' }

      return {
        ...p,
        activity: p.waiting
          ? shuttle
            ? 'boarding'
            : p.atStopNumber === 2 || p.returning
              ? 'delivering'
              : 'loading'
          : 'driving',
      }
    })

    if (service) {
      bus.cruise = speed
      bus.entryClock = -shift
    }
    if (!shuttle) return
    if (section) {
      bus.lineNumber = section.lineNumber
      bus.stations = section.stations
      bus.fullLine = section.fullLine
      bus.boardingStops = [new Map(), new Map()]
    }

    if (service) {
      const wallClearance = (x, y) => clearSidewalk(x, y, 0.56)

      for (const trip of shuttlePassengers(
        service,
        bus,
        time(0),
        wallClearance,
        boundary,
        monuments,
      )) {
        if (section && trip.origin && !trip.origin.second) {
          const station = trip.road.stations[trip.origin.number - 1].station
          const side = lanes.indexOf(trip.road)
          const { footway } = trip.origin
          const kerb = footway.at(footway.length)

          bus.boardingStops[side].set(station.id, [kerb.x, kerb.y])
        }

        const rider = add('rider', null, trip.pose)

        rider.vehicleId = bus.id
        rider.shuttleTrip = trip
        rider.clearSidewalk = clearSidewalk
      }

      return
    }

    for (let n = 0; n < 3; n++) {
      const rider = add('rider', path, (t) => {
        const p = bus.pose(t)

        if (p.hidden) return { ...p, activity: 'offDuty', carrier: null }

        const boarded = !p.waiting || p.atStop > 4 + n * 0.65

        if (boarded)
          return { ...p, hidden: true, activity: 'riding', carrier: bus.id }

        const side = (p.road ? 1 : p.returning ? -1 : 1) * (2.5 + n * 0.6)

        return {
          ...p,
          x: p.x - Math.sin(p.h) * side,
          y: p.y + Math.cos(p.h) * side,
          activity: (p.inbound ?? p.returning) ? 'alighting' : 'waiting',
        }
      })

      rider.vehicleId = bus.id
      rider.clearSidewalk = clearSidewalk
    }
  })
  drives.slice(5, 11).forEach(({ path }, i) => {
    const pair = boundary && pairs.length ? pairs[i % pairs.length] : null

    if (pair) {
      const cycle = throughService(...pair, 3.8, 0)
      const exits = pair.map((lane) => campusExit(lane, boundary, monuments))

      const cyclist = add('cycle', pair[0], (t) => {
        const p = cycle(t + i * 8)

        return {
          ...p,
          ...(p.hidden ? null : exits[Number(p.inbound)]),
          activity: p.hidden ? 'offCampus' : 'cycling',
        }
      })

      cyclist.cruise = 3.8
      cyclist.entryClock = -i * 8
    } else {
      const circuit = roadCircuit(path)

      const profile = drivingProfile(circuit, 3.8)

      add('cycle', circuit, (t) => {
        const { distance, speed } = profile.at(
          (t + (i * 26) / 3.8) % profile.duration,
        )

        return {
          ...circuit.at(distance),
          route: circuit,
          distance,
          speed,
          activity: 'cycling',
        }
      })
    }
  })

  roadCars(network, add)

  const walkways = lines
    .filter((r) => !['secondary', 'steps'].includes(r.use))
    .flatMap((r) =>
      clearRuns(
        r.path,
        buildings,
        ['service', 'residential', 'unclassified'].includes(r.use) ? 4 : 3.1,
        clearSidewalk,
      ).map((path) => ({ ...r, path })),
    )

  const walks = campusWalks(
    walkways,
    buildings,
    fields,
    elevation,
    clearSidewalk,
    studentSample,
    crossings.blocksApproach,
  )

  const entrances = new Map(
    walks.flatMap(({ visit }) => (visit ? [[visit.place.id, visit]] : [])),
  )

  for (const {
    visit,
    walk,
    phase,
    origin,
    destination,
    approach,
    originPlace,
    destinationPlace,
  } of walks) {
    const speed = 1.52,
      dwell = visit ? 13 : 0.6

    const profiles = entranceJourney(visit, speed)
    const travel = profiles?.[0].duration ?? walk.length / speed
    const legTime = travel + dwell

    // Visitors start on the approach, so the first arrival is visible during a short visit to the blog.
    const offset = visit
      ? Math.max(0, (approach - 12) / speed + dwell)
      : phase * 2 * legTime

    const actor = add('student', walk, (t) => {
      const p = journey(walk, t + offset, speed, dwell, profiles)

      return visit
        ? {
            ...visitPose(p, visit),
            secondsToSeat: p.returning ? 0 : legTime - p.atStop,
          }
        : {
            ...p,
            activity: p.waiting ? 'arrived' : 'walking',
            secondsToDestination: legTime - p.atStop,
            venue: p.waiting ? (p.returning ? destination : origin) : null,
            destination: p.waiting ? null : p.returning ? origin : destination,
          }
    })

    actor.stopover = (p, civil) => {
      const place = p.returning && !visit ? destinationPlace : originPlace

      return venueStopover(
        p,
        entrances.get(place?.id),
        clearSidewalk,
        crossings.blocksApproach,
        civil,
      )
    }
    actor.entryClock = 2 * legTime + dwell - offset
    actor.clearSidewalk = clearSidewalk
    if (visit) {
      actor.visit = visit
      actor.returnDelay = (p) => {
        if (p.seated) return Math.max(0, dwell - p.atStop)
        if (p.returning || p.waiting) return 0

        // The return profile retraces the outward one in reverse time,
        // including the slower stair flight and the level landing.
        return dwell + 2 * (legTime - p.atStop)
      }
    }
  }

  for (const f of fields.filter((f) => f.use.includes('soccer'))) {
    const base = items.length
    const stadium = stadiumLayout(f)

    for (let n = 0; n < 7; n++) {
      const track = stadium.lane(n + 0.5)

      add('runner', track, (t) => {
        const speed = 2.5 + (n % 3) * 0.25
        const offset = t * speed + (track.length * n) / 7

        return {
          ...track.at(offset),
          route: track,
          distance: offset % track.length,
          speed,
          waiting: false,
          activity: 'running',
          lap: 1 + Math.floor(offset / track.length),
          venue: f.name,
        }
      })
    }

    registerSport(f, base)
  }

  for (const field of fields.filter((p) => p.use === 'basketball')) {
    const courts = field.courts ?? [field]
    const count = Math.min(3, courts.length)

    for (let group = 0; group < count; group++) {
      const base = items.length

      const index =
        count === 1
          ? 0
          : Math.round((group * (courts.length - 1)) / (count - 1))

      halfCourtGame(
        { ...courts[index], name: field.name },
        (kind, path, pose) => {
          const actor = add(kind, path, (t) => pose(t + group * 4.25))

          return { id: actor.id, pose }
        },
      )
      registerSport(field, base)
    }
  }

  for (const field of fields.filter((p) => p.use === 'swimming' && p.basins))
    swimPractice(field, elevation, add)

  function registerSport(field, start) {
    const walk = shelterWalk(
      field,
      buildings,
      fields.filter((f) => f.use === 'swimming'),
      entrances,
    )

    const sport = { walk, field }

    for (const actor of items.slice(start)) {
      actor.sport = sport
      actor.clearSidewalk = clearSidewalk
    }
  }

  const shifts = {}

  for (const actor of items) {
    if (!['car', 'van', 'shuttle', 'cycle', 'student'].includes(actor.kind))
      continue

    const n = shifts[actor.kind] ?? 0

    shifts[actor.kind] = n + 1
    actor.service = { rank: ((n + 1) * 0.61803398875) % 1 }
  }

  return items
}
