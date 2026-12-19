import type { Coordinate } from '../kernel/geo-types'
import type {
  CampusField,
  TrafficCampus,
  PublishedSection,
} from '../kernel/model-types'
import type { CampusLocaleCode } from '../data/campus-language'
import type { CampusPlace } from '../page-types'
import type { CampusActor, CampusPose } from './traffic/actor-types'
import type { Road } from './traffic/traffic-types'
import type { Doorway } from './traffic/visit-types'

interface Service {
  path?: Road
  shuttle: boolean
  section?: PublishedSection
  lanes?: readonly [Road, Road]
  startsInbound?: boolean
  departure?: number
}
type PoseAt = (time: number, civil?: number) => CampusPose

import { dailySample } from '../kernel/daily-variation'
import { interiorActivityNames } from '../data/interior-activity-names'
import { yardText } from '@/pages/post/components/factory-yard/i18n/index'
import {
  compass,
  kmh,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/road-readout'
import { visitPose } from './traffic/visits'
import { walkingItinerary } from './traffic/walking-itinerary'
import { campusWalks } from './traffic/outdoor-walk'
import { clearResidencePorch } from '../world/landmarks/residence-porch'
import { forecourtStanding, forecourtWait } from './traffic/forecourt-wait'
import { nearbyNightResidence, venueStopover } from './traffic/venue-stopover'
import { pedestrianCrossings } from './traffic/pedestrian-crossings'
import { squareObstacles } from '../world/landmarks/spring-square-layout'
import { entranceJourney } from './traffic/entrance-walk'
import { clearRuns, walkingClearance } from '../kernel/clearance'
import { campusAccessPoints } from './traffic/campus-exit'
import {
  campusDrives,
  campusExit,
  protectCoachTurns,
} from './traffic/road-network'
import { roadCars, roadCircuit, throughService } from './traffic/motor-traffic'
import { roundTrip } from './traffic/round-trip'
import { campusParking } from './traffic/car-parking'
import { roadBodySizes } from './traffic/traffic-bodies'
import { frontageLane } from './traffic/roadside-stops'
import { localCycling } from './traffic/local-cycling'
import { drivingProfile } from './traffic/driving-profile'
import { shuttlePassengers } from './traffic/shuttle-passengers'
import { shuttleRoads } from './traffic/shuttle-lines'
import { doorTravel, shuttleDwell } from './traffic/shuttle-stop'
import { serviceStopName } from '../data/landmarks'
import { shuttleOpens } from './attendance'
import { floorUse, venueKind } from '../data/venues'
import { campusDayType, simulationStartHour } from './teaching-day'
import { campusSun } from './campus-sun'
import { shelterWalk } from './activities/shelter-walk'
import { tracksidePlacements } from '../world/sports/trackside-layout'
import { swimPractice } from './activities/swimming'
import { showerWindow } from './campus-weather'
import { sportsActivityNames } from './activities/outdoor-games'
import { footballPractice } from './activities/football-game'
import { tennisPractice } from './activities/tennis-rally'
import { stadiumLayout } from '../world/sports/athletics'
import { halfCourtMatch } from './activities/basketball-match'
import { halfCourtGame } from '../world/sports/court'
import { CampusPath as Path } from './traffic/campus-path'

export function campusDay(reducedMotion = false, worldSeed?: string) {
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
    tick(seconds: number) {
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
      const { start, end, peak, mist } = showerWindow(
        this.elapsed,
        this.civilHours(),
        worldSeed,
      )

      const rain =
        peak *
        Math.max(
          0,
          Math.min(1, (this.elapsed - start) / 8, (end - this.elapsed) / 8),
        )

      const hour = this.hour()

      const fog = mist * Math.max(0, 1 - Math.abs(hour - sun.sunrise) / 1.3)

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

export function shuttleSelection<
  T extends {
    place: { kind: string; id: string }
    pose?: { carrier?: string | null } | null
  },
>() {
  let passenger: T | null = null
  let carrier: string | null | undefined

  return {
    select(item?: T | null) {
      passenger = item?.place.kind === 'rider' ? item : null
      carrier = passenger?.pose?.carrier
    },
    update(items: readonly T[]) {
      if (!passenger || carrier === passenger.pose?.carrier) return null

      carrier = passenger.pose?.carrier

      return carrier
        ? (items.find((o) => o.place.id === carrier) ?? null)
        : passenger
    },
  }
}

function route(points: Coordinate[]) {
  return new Path(points, 1.2)
}

const actors: Record<string, readonly string[]> = {
  player: ['篮球队员', 'Basketball player'],
  ball: ['篮球', 'Basketball'],
  shuttle: ['校车', 'Shuttle'],
  rider: ['乘客', 'Passenger'],
  van: ['配送车', 'Delivery van'],
  car: ['小汽车', 'Car'],
  cycle: ['骑行者', 'Cyclist'],
  student: ['学生', 'Student'],
  runner: ['跑步者', 'Runner'],
  footballer: ['足球队员', 'Football player'],
  spectator: ['看台观众', 'Spectator'],
  tennisPlayer: ['网球队员', 'Tennis player'],
  swimmer: ['游泳学生', 'Student swimmer'],
}

const activityNames: Record<string, readonly string[]> = {
  ...sportsActivityNames,
  ...interiorActivityNames,
  shopOpen: ['营业中', 'Open for shopping'],
  lobbyWait: ['门厅等候', 'Waiting in the lobby'],
  ascending: ['上楼', 'Going upstairs'],
  descending: ['下楼', 'Going downstairs'],
  upSteps: ['上台阶', 'Walking up steps'],
  downSteps: ['下台阶', 'Walking down steps'],
  controllingDribble: ['单手控球', 'Dribbling one-handed'],
  readyToCatch: ['伸手接球', 'Reaching for the pass'],
  passingToTeammate: ['传给队友', 'Passing to a teammate'],
  gatheringShot: ['收球准备投篮', 'Gathering for the shot'],
  shotFollowThrough: ['投篮后压腕', 'Following through on the shot'],
  dribbling: ['运球', 'Dribbling'],
  passing: ['传球', 'Pass in flight'],
  shooting: ['投篮', 'Shot in the air'],
  basket: ['投中 · 回球', 'Scored · retrieving ball'],
  rebound: ['篮板球', 'Rebound'],
  offball: ['跑位接应', 'Moving off the ball'],
  yielding: ['让行', 'Giving way'],
  queued: ['排队等候', 'Waiting in traffic'],
  overtaking: ['借道超越', 'Overtaking'],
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
  readingPassage: ['细读这一页', 'Reading the open page'],
  reviewingScreen: ['查看屏幕上的文稿', 'Reviewing the document on screen'],
  readingResults: ['核对检索结果', 'Reading search results'],
  checkingConnections: ['核对电路接线', 'Checking circuit connections'],
  readingNotes: ['重读笔记', 'Reading back through notes'],
  restingChopsticks: ['放低筷子慢慢咀嚼', 'Pausing between bites'],
  studyingStillLife: ['端详写生对象', 'Studying the subject'],
  drinkingWater: ['课间喝水', 'Drinking from a water bottle'],
  checkingTimetable: ['查看下节课表', 'Checking the next period'],
  packingNotebook: ['收拾课本和笔记', 'Putting away class notes'],
  stretchingAtDesk: ['在座位上伸展', 'Stretching at the desk'],
  reviewingOutline: ['翻看讲课提纲', 'Reviewing lesson notes'],
  writingBoard: ['在黑板上板书', 'Writing on the board'],
  erasingBoard: ['擦黑板', 'Erasing the board'],
  turningAtBoard: ['在讲台上转身', 'Turning at the front of the class'],
  askingQuestion: ['向学生提问', 'Asking the class a question'],
  hearingAnswer: ['听学生回答', 'Listening to a student’s answer'],
  explainingLesson: ['讲解课程内容', 'Explaining the lesson'],
  raisingHand: ['举手应答', 'Raising a hand'],
  answeringQuestion: ['回答提问', 'Answering the question'],
  listeningInClass: ['听课堂问答', 'Listening to the discussion'],
  teaching: ['授课', 'Teaching'],
  lessonPrep: ['课间备课', 'Preparing lessons'],
  inAudience: ['听报告', 'Listening to the talk'],
  rally: ['对打练习', 'Rally practice'],
  auditorium: ['在会场', 'At the auditorium'],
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
  portioningFood: ['用餐勺分菜', 'Portioning food with a ladle'],
  stirringFood: ['搅拌菜盆里的菜', 'Stirring a serving pan'],
  packingMeal: ['包好外带餐点', 'Wrapping a takeaway order'],
  wipingCounter: ['擦拭供餐台', 'Wiping down the counter'],
  cleaningCounter: ['收拾供餐台', 'Cleaning the counter'],
  sleeping: ['夜间休息', 'Asleep'],
  selfStudy: ['自习', 'Independent study'],
  bedtime: ['准备就寝', 'Getting ready for bed'],
  waking: ['起床', 'Getting up'],
  boarding: ['停靠上下客', 'At the stop'],
  offDuty: ['休息中', 'Off duty'],
  offCampus: ['已驶离校园', 'Off campus'],
  driving: ['行驶中', 'On the road'],
  checkingShuttle: [
    '查看手机上的校车信息',
    'Checking shuttle times on a phone',
  ],
  watchingForShuttle: ['转身张望来车', 'Looking out for the shuttle'],
  waitingInRain: ['撑伞候车', 'Waiting under an umbrella'],
  waiting: ['候车', 'Waiting for the shuttle'],
  toShuttle: ['步行去校车站', 'Walking to the shuttle stop'],
  fromShuttle: ['离站步行', 'Walking from the shuttle stop'],
  boardingShuttle: ['步行上车', 'Boarding the shuttle'],
  riding: ['乘车中', 'On board'],
  alighting: ['下车步行', 'Leaving the shuttle'],
  delivering: ['卸货交接', 'Unloading'],
  loading: ['装车', 'Loading'],
  cycling: ['骑行', 'Cycling'],
  parkedCycle: ['已停放自行车', 'Bicycle parked'],
  parkedCar: ['已停车', 'Parked'],
  resting: ['休息', 'Resting'],
  arrived: ['短暂停留', 'Brief stop'],
  shoulderBreak: ['转动肩膀放松', 'Rolling the shoulders'],
  lookingAround: ['环顾四周', 'Looking around'],
  checkingPhone: ['看手机', 'Checking phone'],
  umbrellaBreak: ['撑伞稍候', 'Waiting under an umbrella'],
  waterBreak: ['喝水', 'Drinking water'],
  running: ['绕场慢跑', 'Running a lap'],
  swimming: ['泳道往返游', 'Swimming laps'],
  walking: ['步行', 'Walking'],
  reading: ['阅读', 'Reading'],
  turningPages: ['翻阅图书', 'Turning pages'],
  catalogueSearch: ['检索馆藏', 'Searching the catalogue'],
  takingNotes: ['写笔记', 'Taking notes'],
  typingNotes: ['整理文档', 'Typing a document'],
  consultingAtlas: ['查阅参考图册', 'Consulting a reference atlas'],
  readingNotices: ['查看公告', 'Reading the noticeboard'],
  stretching: ['在训练垫上伸展', 'Stretching on the mat'],
  choosingGroceries: ['在货架前选购', 'Browsing groceries'],
  checkingOut: ['在收银台结账', 'Paying at the till'],
  browsingShelves: ['在书架前选书', 'Browsing the shelves'],
  scanningBook: ['自助借还书', 'Scanning a library book'],
  choosingJournal: ['挑选期刊', 'Choosing a journal'],
  eatingMeal: ['用筷进餐', 'Eating with chopsticks'],
  carryingTray: ['端餐盘去回收台', 'Carrying a tray to the return counter'],
  sketching: ['对照静物写生', 'Sketching the still life'],
  returningTray: ['送还餐盘', 'Returning a tray'],
  sortingFiles: ['分拣打印资料', 'Sorting printouts'],
  testingBoard: ['检查电路板', 'Inspecting a circuit board'],
  adjustingScope: ['调试示波器', 'Adjusting an oscilloscope'],
  charting: ['填写记录', 'Filling in a record'],
  checkingSupplies: ['清点诊疗用品', 'Checking clinical supplies'],
  walkingToStation: ['室内步行', 'Walking through the room'],
  class: ['上课', 'In class'],
  break: ['换课', 'Changing classes'],
  headingToWashroom: ['去楼层洗手间', 'Walking to the washroom'],
  backFromWashroom: ['从洗手间回座', 'Returning from the washroom'],
  washroomBreak: ['在洗手间', 'Washroom break'],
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

const serviceLabels: Record<string, Record<string, readonly string[]>> = {
  office: { open: ['办公中', 'Offices open'] },
  auditorium: { open: ['会场开放', 'Auditorium open'] },
  foyer: { open: ['开放中', 'Open'] },
  gym: { open: ['开放中', 'Open'] },
  lab: { open: ['实验室开放', 'Labs open'] },
  clinic: { open: ['接诊中', 'Clinic open'] },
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

export function selectionStatus(
  place: CampusPlace | undefined | null,
  activity: string | null | undefined,
  lang: CampusLocaleCode,
  pose?: Partial<CampusPose> | null,
  floor?: number,
) {
  const i = lang === 'en' ? 1 : 0

  if (place?.kind === 'building') {
    const kind = floorUse(place, floor)

    const state =
      activity === kind || activity === 'enter' || activity === 'leave'
        ? 'open'
        : activity

    const label = kind && state && serviceLabels[kind]?.[state]

    if (label) return label[i]
  }
  if (pose?.atStopNumber) {
    const stop = serviceStopName(
      place?.kind,
      pose.atStopNumber,
      lang,
      pose.atStation ?? undefined,
    )

    if (place?.kind === 'shuttle' && activity === 'boarding') {
      let doors = ['上下客', 'Boarding and alighting']

      if (pose.atStop != null && pose.atStop < doorTravel)
        doors = ['正在开门', 'Doors opening']
      else if (pose.atStop != null && pose.atStop > shuttleDwell - doorTravel)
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
    pose?.speed != null &&
    pose.h != null &&
    Number.isFinite(pose.speed) &&
    Number.isFinite(pose.h)
  ) {
    return yardText(
      pose.speed < 0.2 ? 'waiting' : compass(pose.h) + ' · ' + kmh(pose.speed),
      lang,
    )
  }
  if (activity === 'arrived' && pose?.indoor)
    return ['楼内休息', 'Resting inside'][i]
  if (activity === 'sheltering' && pose?.forecourt)
    return ['在宿舍楼前休息', 'Resting outside the residence'][i]
  if (pose?.station && pose.detail === 'walkingToStation' && pose.returning)
    return ['走回座位', 'Returning to the seat'][i]
  if (pose?.detail && activityNames[pose.detail])
    return activityNames[pose.detail][i]
  if (activity && activityNames[activity]) return activityNames[activity][i]
  if (place?.kind === 'sport') return ['运动场地', 'Sports ground'][i]
  if (place?.kind === 'plaza') return ['校园广场', 'Campus square'][i]
  if (place?.kind === 'monument') return ['校门', 'Campus gate'][i]

  return ''
}

/** @param {import('../kernel/model-types').TrafficCampus} campus */
export function makeTraffic({
  roads,
  fields,
  buildings,
  boundary,
  shuttleSections = [],
  plazas = [],
  studentSample,
  worldSeed,
  monuments = [],
  elevation = () => 0,
}: TrafficCampus) {
  const items: CampusActor[] = []
  const counts: Record<string, number> = {}

  function add(
    kind: string,
    path: Road | null | undefined,
    pose: PoseAt,
  ): CampusActor {
    const n = (counts[kind] ?? 0) + 1

    counts[kind] = n

    const [cn, en] = actors[kind]

    const actor: CampusActor = {
      kind,
      id: kind + '-' + n,
      name: cn + ' ' + n,
      english: en + ' ' + n,
      path,
      pose,
      mobile: true,
      worldSeed,
    }

    items.push(actor)

    return actor
  }

  const crossings = pedestrianCrossings(roads)

  const lines = roads
    .filter((r) => r.points.length >= 2)
    .map((r) => ({ use: r.use, path: route(crossings.footpathPoints(r)) }))
    .filter((r) => r.path.length >= 30)

  const porches: Doorway[] = []
  const trackside = fields.flatMap((field) => tracksidePlacements(field))

  const fieldObstacles = [
    ...fields.filter((f) => f.use === 'swimming'),
    ...trackside,
  ]

  const clearGround = walkingClearance([
    ...buildings,
    ...plazas.flatMap(squareObstacles),
    ...trackside,
  ])

  const clearSidewalk = (x: number, y: number, radius?: number) =>
    clearGround(x, y, radius) &&
    porches.every((door) => clearResidencePorch(door, x, y, radius))

  const drives = lines
    .filter((r) =>
      ['residential', 'service', 'unclassified'].includes(r.use ?? ''),
    )
    .flatMap((r) =>
      clearRuns(r.path, buildings, 6.3, clearSidewalk).map((path) => ({
        ...r,
        path,
      })),
    )
    .sort((a, b) => b.path.length - a.path.length)

  const network = campusDrives(roads, buildings, boundary)

  const exits = campusAccessPoints(
    boundary?.length
      ? [
          ...network.accessPoints,
          ...shuttleSections.flatMap((s) => [
            s.points[0],
            s.points[s.points.length - 1],
          ]),
        ]
      : [],
    monuments,
    [...monuments, ...shuttleSections.flatMap((s) => s.stations), ...buildings],
  )

  const pairs = network.paths
    .flatMap((path, i) =>
      i % 2 ? [] : [[path, network.paths[i + 1]] as const],
    )
    .sort((a, b) => a[0].length - b[0].length)

  const localServices = drives
    .slice(0, 5)
    .map(({ path }, i) => ({ path, shuttle: i % 2 === 0 }))

  const vans = localServices.filter((s) => !s.shuttle)

  const services: Service[] = []
  const returning: Service[] = []
  const extraServices: Service[] = []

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

  protectCoachTurns(
    network.paths,
    services.flatMap((run) => run.lanes ?? []),
  )

  const nextDeparture = new Map<string, number>()

  // Give the longest trips the first slots at shared gates so a queue at a
  // pedestrian crossing does not delay their entire return journey.
  const firstLeg = (run: Service) =>
    run.lanes![run.startsInbound ? 1 : 0].length

  const departures = services
    .filter(
      (run): run is Service & { section: PublishedSection } =>
        run.section != null,
    )
    .sort(
      (a, b) =>
        Number(b.section.sharedGate) - Number(a.section.sharedGate) ||
        firstLeg(b) - firstLeg(a),
    )

  for (const run of departures) {
    const { section } = run

    const gate = (
      run.startsInbound
        ? section.points[section.points.length - 1]
        : section.points[0]
    ).join(',')

    run.departure = Math.max(
      (section.lineNumber - 1) * 5,
      nextDeparture.get(gate) ?? 0,
    )
    if (worldSeed != null)
      run.departure +=
        2 * dailySample(0, gate, 'first bus ' + run.departure, worldSeed)

    nextDeparture.set(gate, run.departure + shuttleDwell + 3)
  }

  const parking = campusParking(buildings, clearSidewalk)
  const deliveryRoutes = new Map<Road, Road>()

  services.forEach((run, i) => {
    const { path, shuttle, section, lanes, startsInbound = false } = run
    const speed = shuttle ? 5.5 : 4
    const dwell = shuttle ? shuttleDwell : 12

    // The opening view is 10:00. Its shuttles have already left their gates.
    const shift = section
      ? (simulationStartHour - shuttleOpens) * 15 - (run.departure ?? 0)
      : i * 11

    const time = (t: number) => t + shift

    let pair: readonly [Road, Road] | null =
      lanes ?? (boundary && pairs.length ? pairs[(i * 2) % pairs.length] : null)

    if (!shuttle && pair && buildings.some((b) => b.name)) {
      let mostStops = -1

      for (let j = 0; j < pairs.length; j++) {
        const lanes = pairs[(i * 2 + j) % pairs.length]

        const delivery = lanes.map((road) => {
          if (!deliveryRoutes.has(road))
            deliveryRoutes.set(
              road,
              frontageLane(road, buildings, clearSidewalk, 'delivery'),
            )

          return deliveryRoutes.get(road)!
        })

        const stops = new Set(
          delivery.flatMap(
            (road) => road.stations?.map((s) => s.station!.name) ?? [],
          ),
        ).size

        if (stops > mostStops) {
          pair = [delivery[0], delivery[1]]
          mostStops = stops
        }
        if (stops >= 2) break
      }
    }

    for (const road of pair ?? [])
      parking.reserve(road, shuttle ? roadBodySizes.shuttle : roadBodySizes.van)

    const laneExits = pair?.map((road) => campusExit(road, boundary, exits))

    const service = pair
      ? throughService(pair[0], pair[1], speed, dwell, startsInbound)
      : null

    const profiles =
      service || !path
        ? null
        : ([
            drivingProfile(path, speed),
            drivingProfile(
              { length: path.length, at: (d) => path.at(path.length - d) },
              speed,
            ),
          ] as const)

    if (!service && !path) return

    const sample: PoseAt = service ?? roundTrip(path!, speed, dwell, profiles)
    const startLane = pair ? pair[startsInbound ? 1 : 0] : path

    const bus = add(shuttle ? 'shuttle' : 'van', startLane, (t) => {
      const p = sample(time(t))

      if (p.hidden) return { ...p, activity: 'offCampus' }

      const kind = shuttle ? 'shuttle' : 'van'

      const current = service
        ? p.atStopNumber
        : p.waiting
          ? p.returning
            ? 2
            : 1
          : null

      const next = service ? p.nextStopNumber : p.returning ? 1 : 2
      const exit = laneExits?.[Number(Boolean(p.inbound))]

      const named = (
        number: number,
        lang: CampusLocaleCode,
        station?: typeof p.atStation,
      ) => serviceStopName(kind, number, lang, station ?? undefined)

      return {
        ...p,
        destination: next
          ? named(next, 'zh', p.nextStation)
          : exit?.destination,
        destinationEnglish: next
          ? named(next, 'en', p.nextStation)
          : exit?.destinationEnglish,
        destinationAlong: next ? undefined : exit?.destinationAlong,
        venue: current ? named(current, 'zh', p.atStation) : null,
        venueEnglish: current ? named(current, 'en', p.atStation) : undefined,
        activity: p.waiting
          ? shuttle
            ? 'boarding'
            : p.atStopNumber === 2 ||
                p.returning ||
                (p.inbound && p.road?.stations?.length === 1)
              ? 'delivering'
              : 'loading'
          : 'driving',
      }
    })

    if (service) {
      bus.cruise = speed
      bus.entryClock = -shift
    }
    if (!shuttle) {
      bus.returnApproaches = pair?.[startsInbound ? 0 : 1].approaches

      return
    }
    if (section) {
      bus.lineNumber = section.lineNumber
      bus.stations = section.stations
      bus.fullLine = section.fullLine
      bus.boardingStops = [new Map(), new Map()]
    }

    if (service) {
      const wallClearance = (x: number, y: number) => clearSidewalk(x, y, 0.56)

      for (const trip of shuttlePassengers(
        service,
        bus,
        time(0),
        wallClearance,
        boundary,
        exits,
      )) {
        if (section && trip.origin && !trip.origin.second) {
          const station = trip.road.stations?.[trip.origin.number - 1].station
          const side = lanes?.indexOf(trip.road) ?? -1
          const { footway } = trip.origin
          const kerb = footway.at(footway.length)

          if (station)
            bus.boardingStops?.[side]?.set(station.id, [kerb.x, kerb.y])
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

        const boarded = !p.waiting || (p.atStop ?? 0) > 4 + n * 0.65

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

    if (!pair || i % 2 === 1) {
      const parkingLane = frontageLane(
        roadCircuit(path),
        [...buildings, ...fields],
        clearSidewalk,
        'cycle',
      )

      const trip = localCycling(parkingLane)

      if (trip) {
        parking.reserve(parkingLane, roadBodySizes.cycle)

        const cyclist = add('cycle', parkingLane, trip)

        cyclist.cruise = 3.8
        cyclist.entryClock = 0

        return
      }
    }
    if (pair) {
      const cycle = throughService(pair[0], pair[1], 3.8, 0)
      const laneExits = pair.map((lane) => campusExit(lane, boundary, exits))

      const cyclist = add('cycle', pair[0], (t) => {
        const p = cycle(t + i * 8)

        return {
          ...p,
          ...(p.hidden ? null : laneExits[Number(p.inbound)]),
          activity: p.hidden ? 'offCampus' : 'cycling',
        }
      })

      cyclist.cruise = 3.8
      cyclist.entryClock = -i * 8
    }
  })

  roadCars(
    network,
    add,
    worldSeed,
    (path) => campusExit(path, boundary, exits),
    buildings.length ? parking.assign : undefined,
  )

  const walkways = lines
    .filter((r) => !['secondary', 'steps'].includes(r.use ?? ''))
    .flatMap((r) =>
      clearRuns(
        r.path,
        buildings,
        ['service', 'residential', 'unclassified'].includes(r.use ?? '')
          ? 4
          : 3.1,
        clearSidewalk,
      ).map((path) => ({ ...r, path })),
    )

  const { walks, entrances } = campusWalks(
    walkways,
    buildings,
    fields,
    elevation,
    clearSidewalk,
    studentSample,
    crossings.blocksApproach,
    worldSeed,
  )

  const canWaitAt = forecourtStanding(entrances.values(), crossings)

  const residenceDoors = [...entrances.values()].filter((v): v is Doorway =>
    Boolean(v && venueKind(v.place) === 'dorm'),
  )

  porches.push(
    ...[...entrances.values()].filter((v): v is Doorway =>
      Boolean(v?.place.entrancePhoto),
    ),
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
    alternative,
  } of walks) {
    const speed = 1.52,
      dwell = visit ? 13 : 0.6

    const profiles = entranceJourney(visit, speed)
    const travel = profiles?.[0].duration ?? walk.length / speed
    const legTime = travel + dwell

    const walkerId = 'student-' + ((counts.student ?? 0) + 1)

    const initialPhase =
      worldSeed == null
        ? (phase ?? 0)
        : dailySample(0, walkerId, 'initial walk', worldSeed)

    // Visitors start on the approach, so the first arrival is visible during a short visit to the blog.
    const offset = visit
      ? Math.max(0, ((approach ?? 0) - 12) / speed + dwell)
      : initialPhase * 2 * legTime

    const itinerary =
      worldSeed && !visit
        ? walkingItinerary(
            origin,
            alternative
              ? [{ walk, destination }, alternative]
              : [{ walk, destination }],
            walkerId,
            worldSeed,
            initialPhase,
          )
        : null

    const sample = roundTrip(walk, speed, dwell, profiles)

    const actor = add(
      'student',
      walk,
      itinerary?.pose ??
        ((t) => {
          const p = sample(t + offset)

          return visit
            ? {
                ...visitPose(p, visit),
                secondsToSeat: p.returning ? 0 : legTime - (p.atStop ?? 0),
              }
            : {
                ...p,
                activity: p.waiting ? 'arrived' : 'walking',
                secondsToDestination: legTime - (p.atStop ?? 0),
                venue: p.waiting ? (p.returning ? destination : origin) : null,
                destination: p.waiting
                  ? null
                  : p.returning
                    ? origin
                    : destination,
              }
        }),
    )

    actor.pauseOutside = (p, civil) =>
      forecourtWait(
        p,
        clearSidewalk,
        crossings,
        canWaitAt,
        dailySample(
          Math.floor(civil / 24),
          actor.id,
          'forecourt break ' + (p.lap ?? 0) + '/' + p.venue,
          actor.worldSeed,
        ),
        actor.worldSeed
          ? dailySample(
              Math.floor(civil / 24),
              actor.id,
              'rest spot ' + p.lap,
              actor.worldSeed,
            )
          : 0,
      )
    actor.stopover = (p, civil) => {
      const place =
        p.returning && !visit
          ? alternative && p.route === alternative.walk
            ? alternative.place
            : destinationPlace
          : originPlace

      return (
        venueStopover(
          p,
          place?.id ? entrances.get(place.id) : undefined,
          clearSidewalk,
          crossings.blocksApproach,
          civil,
        ) ??
        (!visit
          ? nearbyNightResidence(
              p,
              residenceDoors,
              clearSidewalk,
              crossings.blocksApproach,
              civil,
            )
          : null) ??
        actor.pauseOutside!(p, civil)
      )
    }
    actor.entryClock = itinerary?.entryClock ?? 2 * legTime + dwell - offset
    actor.clearSidewalk = clearSidewalk
    actor.canWaitAt = canWaitAt
    if (visit) {
      actor.visit = visit
      actor.returnDelay = (p) => {
        if (p.seated) return Math.max(0, dwell - (p.atStop ?? 0))
        if (p.returning || p.waiting) return 0

        // The return profile retraces the outward one in reverse time,
        // including the slower stair flight and the level landing.
        return dwell + 2 * (legTime - (p.atStop ?? 0))
      }
    }
  }

  for (const f of fields.filter((f) => f.use?.includes('soccer'))) {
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

      const game =
        field.courtsIllustrated && group === 0 ? halfCourtMatch : halfCourtGame

      game(
        {
          ...courts[index],
          name: field.name,
          worldSeed,
          sessionId: field.courts ? field.id + '-' + index : null,
        },
        (kind: string, path: Road | null, pose: PoseAt, matchSide?: number) => {
          const actor = add(kind, path, (t, civil) =>
            pose(t + group * 4.25, civil),
          )

          if (matchSide != null) actor.matchSide = matchSide

          return { id: actor.id, pose }
        },
      )
      registerSport(field, base)
    }
  }

  for (const field of fields.filter((p) => p.use === 'swimming' && p.basins))
    swimPractice(field, elevation, add)

  for (const field of fields) {
    if (field.name === '太极运动场')
      footballPractice(field, stadiumLayout(field), elevation, add)
    if (field.use === 'tennis' && field.center) tennisPractice(field, add)
  }

  function registerSport(field: CampusField, start: number) {
    const walk = shelterWalk(field, buildings, fieldObstacles, entrances)

    const sport = { walk, field }

    for (const actor of items.slice(start)) {
      actor.sport = sport
      actor.clearSidewalk = clearSidewalk
    }
  }

  const shifts: Record<string, number> = {}
  const cohortOffsets: Record<string, number> = {}

  for (const actor of items) {
    if (!['car', 'van', 'shuttle', 'cycle', 'student'].includes(actor.kind))
      continue

    const n = shifts[actor.kind] ?? 0

    shifts[actor.kind] = n + 1

    const offset = (cohortOffsets[actor.kind] ??=
      worldSeed == null ? 0 : dailySample(0, actor.kind, 'cohort', worldSeed))

    actor.service = { rank: ((n + 1) * 0.61803398875 + offset) % 1 }
    if (actor.cruise && actor.kind !== 'shuttle') {
      const cruise = actor.cruise

      actor.cruiseForDay = (date) =>
        cruise *
        (0.86 + 0.14 * dailySample(date, actor.id, 'cruise', worldSeed))
    }
  }

  return items
}
