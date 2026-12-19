import {
  W,
  plane,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { Group, Mesh } from 'three'
import { floorSample, seatingGroups } from '../../data/campus-population'
import { mezzanineShop } from '../../data/campus-shops'
import { campusShops, labels } from '../../data/landmarks'
import { exteriorOnly, residentialKind, venueKind } from '../../data/venues'
import { bounds, contains } from '../../kernel/footprint'
import type { CampusBuilding, Elevation } from '../../kernel/model-types'
import {
  buildCampusActor,
  limbPose,
  studentOutfits,
  teacherOutfits,
} from '../../models/actor-model'
import { bookAtDesk } from '../../models/book'
import { chalkboard } from '../../models/chalkboard'
import { returnTray, tableMeal } from '../../models/meal-tray'
import { sittingDrop } from '../../sim/activities/chair-motion'
import { classroomSchedule } from '../../sim/activities/classroom-walk'
import { deskVisit } from '../../sim/activities/indoor-task'
import { residenceWindows, roomHours } from '../../sim/residence-hours'
import { simulationStartHour } from '../../sim/teaching-day'
import { entranceApproach } from '../../sim/traffic/entrance-approach'
import type { Visit } from '../../sim/traffic/visit-types'
import type { BedroomResidence } from '../interiors/bedroom-lighting'
import {
  bedroomLightClock,
  connectBedroomWindows,
} from '../interiors/bedroom-lighting'
import { readerHeadphones } from '../interiors/library-bays'
import { tableLightClock } from '../interiors/table-lighting'
import { illustratedEntrance } from '../landmarks/illustrated-entrance'
import { libraryEdge, libraryFront } from '../landmarks/library-front'
import { residenceEntrance } from '../landmarks/residence-entrance'
import { towerCrown, towerFront, towerWindows } from '../landmarks/tower-front'
import { buildingFloorPlan } from './building-floor-plan'
import { commonFacilities } from './common-facilities'
import { flatFace, makeFoundation } from './foundation'
import { bedsideRoute } from './indoor-occupants'
import type { IndoorActor, RoomBuilding } from './interior-layout-types'
import { roomInterior } from './room-interior'
import type { PlanPoint, RoomSeat } from './room-types'
import { displayFloor } from './section-floors'
import type { ClassroomGroup, SectionOccupant } from './section-occupant'
import { stairBay, stairFlight, stairWalk } from './stairs'
import { exteriorDoor, visitTable, wallSpans } from './visit-room'

type StairBay = NonNullable<ReturnType<typeof stairBay>>
type BuildingPlace = CampusBuilding & {
  tier?: 'tower' | 'podium'
  facade?: ReturnType<typeof towerFront>
}

export interface Building extends RoomBuilding {
  place: BuildingPlace
  group: Group
  shell: Group
  top: number
  visit?: Visit
  podium?: Building
  upper?: Building
  residence: (BedroomResidence & { mesh: Mesh }) | null
  walkHeight: (x: number, y: number, distance?: number) => number
  routeHeight: (x: number, y: number, distance?: number) => number
  bedroomPlan?: ReturnType<typeof floorPlan>
  section: (ReturnType<typeof furnishSingle> & { anchor?: PlanPoint }) | null
}

interface FloorFeature {
  level: number
  corners: PlanPoint[]
}

export { displayFloor }

function roofOfHall(p: Part, ring: PlanPoint[], eave: number) {
  const edges = ring
    .slice(1)
    .map((b, i) => [b[0] - ring[i][0], b[1] - ring[i][1]])

  const [dx, dy] = edges.reduce((a, b) =>
    Math.hypot(...a) > Math.hypot(...b) ? a : b,
  )

  const len = Math.hypot(dx, dy),
    u = dx / len,
    v = dy / len

  const us = ring.map(([x, y]) => x * u + y * v),
    vs = ring.map(([x, y]) => -x * v + y * u)

  const a = Math.min(...us) - 0.5,
    b = Math.max(...us) + 0.5,
    c = Math.min(...vs) - 0.45,
    d = Math.max(...vs) + 0.45

  const mid = (c + d) / 2,
    rise = (d - c) * 0.21

  const at = (i: number, j: number, h: number) =>
    W(i * u - j * v, i * v + j * u, eave + h)

  for (const end of [a, b])
    p.poly('body', [at(end, c, 0), at(end, d, 0), at(end, mid, rise)])

  for (const side of [c, d]) {
    const q = [
      at(a, side, 0),
      at(b, side, 0),
      at(b, mid, rise),
      at(a, mid, rise),
    ]

    p.poly('deck', q)
    q.forEach((pt, i) => p.seg('line', pt, q[(i + 1) % 4]))
    for (let x = a + 0.55; x < b; x += 0.55)
      p.seg('detail', at(x, side, 0), at(x, mid, rise))
  }
}

function informationTower(
  place: BuildingPlace,
  elevation: Elevation,
  visit?: Visit,
): Building {
  const levels = place.levels ?? Math.max(5, Math.round(place.height / 3.5))

  const podiumLevels = 4,
    storey = place.height / levels

  const podium = makeBuilding(
    {
      ...place,
      tier: 'podium',
      height: podiumLevels * storey,
      levels: podiumLevels,
    },
    elevation,
    visit,
  )

  const [cx, cy] = place.center

  const rings: PlanPoint[][] = place.rings.map((r) =>
    r.map(([x, y]) => [cx + (x - cx) * 0.49, cy + (y - cy) * 0.54]),
  )

  const upperPlace = {
    ...place,
    rings,
    box: bounds(rings[0]),
    tier: 'tower' as const,
    facade: towerFront(rings[0]),
    height: place.height - podiumLevels * storey,
    levels: levels - podiumLevels,
  }

  const upper = makeBuilding(upperPlace, () => podium.base - 0.24)

  upper.shell.position.y = podiumLevels * storey
  podium.shell.add(upper.shell)

  const cap = podium.base + place.height

  podium.shell.add(towerCrown(upperPlace.facade, cap))

  return {
    ...podium,
    place,
    podium,
    upper,
    roof: cap,
    top: cap + 4.8,
    levels,
  }
}

export function makeBuilding(
  place: BuildingPlace,
  elevation: Elevation,
  visit?: Visit,
) {
  if (!place.tier && place.heightSource === 'documented-minimum')
    return informationTower(place, elevation, visit)

  const shellPart = new Part(),
    group = new Group()

  const { rings, height } = place
  const outer = rings[0]

  const entrance =
    visit ??
    (place.name && place.tier !== 'tower'
      ? illustratedEntrance(place, elevation)
      : null)

  const { base, foundation } = makeFoundation(
    place,
    elevation,
    visit?.minimumBase,
  )

  const top = base + height
  const historic = place.name?.includes('雨红莲')
  const use = venueKind(place)
  const residence = residentialKind(use)
  const hall = use === 'gym'
  const glazed = place.name === '数字图书馆'
  const roof = glazed ? base + height * 0.68 : top
  const wallHeight = roof - base
  const levels = place.levels ?? Math.max(1, Math.round(wallHeight / 3.5))

  const front = glazed
    ? (place.courtyardFront ?? libraryEdge(outer))
    : undefined

  let signLength = 0,
    sign

  flatFace(shellPart, rings, roof, 'deck')
  for (const ring of rings)
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        length = Math.hypot(dx, dy)

      if (length < 0.02) continue

      const floorA = W(...a, base),
        floorB = W(...b, base)

      const aTop = W(...a, roof),
        bTop = W(...b, roof)

      const door = ring === outer && i === entrance?.edge ? entrance : null

      if (door) exteriorDoor(shellPart, door, length, base, roof)
      else shellPart.poly('body', [floorA, floorB, bTop, aTop])

      shellPart.seg('line', aTop, bTop).seg('line', floorA, aTop)

      if (ring === outer && i === front) continue

      const face = plane(
        [...a, roof],
        [dx / length, dy / length, 0],
        [0, 0, -1],
      )

      // GeoJSON outer rings wind clockwise after the latitude axis is reflected.
      const signed = ring
        .slice(1)
        .reduce((area, p, j) => area + ring[j][0] * p[1] - ring[j][1] * p[0], 0)

      const lift = signed < 0 === (ring === outer) ? 0.05 : -0.05

      if (place.facade && ring === outer) {
        towerWindows(
          shellPart,
          face,
          length,
          levels,
          wallHeight / levels,
          lift,
          i === place.facade.end,
        )
        continue
      }

      const pitch = glazed
        ? 3.5
        : use === 'dorm'
          ? 4.6
          : use === 'home'
            ? 3.9
            : hall
              ? 5.8
              : use === 'lab'
                ? 3.7
                : 4.1

      const cols = Math.floor(length / pitch)

      for (let level = 0; level < levels; level++)
        for (let n = 0; n < cols; n++) {
          const w =
              (length / cols) *
              (glazed
                ? 0.94
                : hall
                  ? 0.83
                  : use === 'lab'
                    ? 0.74
                    : residence
                      ? 0.55
                      : 0.62),
            h =
              (wallHeight / levels) *
              (historic ? 0.68 : hall ? 0.32 : residence ? 0.48 : 0.54)

          const u = ((n + 0.5) * length) / cols - w / 2,
            v = ((level + 0.16) * wallHeight) / levels

          if (
            door &&
            level === levels - 1 &&
            u < door.pos + 1.2 &&
            u + w > door.pos - 1.2
          )
            continue

          shellPart.fill2(
            face,
            u,
            v,
            w,
            h,
            residence || (n * 3 + level + i) % 7 === 0 ? 'window' : 'glass',
            lift,
          )
          shellPart.rect2(face, u, v, w, h, 'detail', lift * 1.2)
          if (residence || hall || use === 'lab') {
            shellPart.draw(
              face,
              [u + w * 0.5, v, u + w * 0.5, v + h],
              'detail',
              lift * 1.4,
            )
            if (hall || use === 'lab')
              shellPart.draw(
                face,
                [u, v + h * 0.28, u + w, v + h * 0.28],
                'detail',
                lift * 1.4,
              )
          }
          if (historic)
            shellPart.draw(
              face,
              [
                u + w / 2,
                v,
                u + w / 2,
                v + h,
                u,
                v + h * 0.3,
                u + w,
                v + h * 0.3,
              ],
              'line',
              lift * 1.4,
            )
        }

      if (historic) {
        for (let z = 0.25; z < height; z += 0.3)
          shellPart.draw(face, [0, z, length, z], 'detail', lift * 0.5)

        if (length > signLength && dy < dx) {
          signLength = length
          sign = { face, lift }
        }
      }
    }

  if (historic) {
    roofOfHall(shellPart, outer, top)
    if (sign)
      shellPart.text(
        sign.face,
        '雨 红 莲',
        signLength / 2,
        height * 0.55,
        0.95,
        'ink',
        'middle',
        sign.lift * 2,
      )
  }

  const shell = shellPart.build('shell')

  if (visit && place.entrancePhoto)
    shell.add(residenceEntrance(place, visit, base, elevation))

  if (front !== undefined) {
    let a = outer[front - 1],
      b = outer[front]

    // Looking at the front from the plaza, lettering runs left to right.
    const probe = [
      (a[0] + b[0]) / 2 - (b[1] - a[1]) * 0.001,
      (a[1] + b[1]) / 2 + (b[0] - a[0]) * 0.001,
    ]

    if (contains(probe, outer)) [a, b] = [b, a]

    shell.add(
      libraryFront(a, b, base, roof, top, elevation, entrance?.edge === front),
    )
  }

  group.add(foundation, shell)

  const approach = entrance ? entranceApproach(entrance, base, elevation) : null

  if (approach) group.add(approach.group)

  const building: Building = {
    place,
    group,
    shell,
    base,
    roof,
    top,
    levels,
    visit,
    entrance,
    residence: residentialKind(venueKind(place))
      ? residenceWindows(
          {
            children: shell.children.filter(
              (o): o is Mesh => o instanceof Mesh,
            ),
          },
          place,
          base,
          wallHeight / levels,
        )
      : null,
    walkHeight: approach?.height ?? elevation,
    routeHeight: approach?.surface ?? elevation,
    section: null,
  }

  if (building.residence && venueKind(place) === 'dorm') {
    building.bedroomPlan = floorPlan(building)
    connectBedroomWindows(building.residence, building.bedroomPlan.rooms)
  }

  return building
}

function trimOpening(part: Part, hole: PlanPoint[], z: number) {
  for (let i = 1; i < hole.length; i++) {
    const a = hole[i - 1],
      end = hole[i]

    part.poly('body', [
      W(...a, z),
      W(...end, z),
      W(...end, z - 0.19),
      W(...a, z - 0.19),
    ])
    part.seg('line', W(...a, z), W(...end, z))
  }
}

// The shell and the cutaway use the same floor plan. Three.js furniture
// geometry is created on first inspection, including for shared typical floors.
function floorPlan(b: Building, entranceLevel = true, sharedStair?: StairBay) {
  const { place, base: z, visit } = b
  const kind = venueKind(place) ?? 'foyer'
  const storey = (b.roof - z) / b.levels

  const stairs =
    sharedStair ?? (b.levels > 1 ? stairBay(place, storey, visit) : null)

  const market = campusShops[place.name ?? '']

  const mezzanine =
    market?.level === 2.5 && stairs && b.levels >= 3
      ? mezzanineShop(place, stairs, z)
      : null

  const plan = buildingFloorPlan<ReturnType<typeof roomInterior>>(
    place,
    {
      levels: b.levels,
      kind,
      distinct: kind !== 'dorm' || labels.includes(place.name ?? ''),
      marketLevel: market?.level,
      opening: mezzanine?.corners,
      entranceServices: entranceLevel ? commonFacilities(kind, place) : [],
    },
    (floorKind, facility, services, opening, level) =>
      roomInterior(
        b,
        floorKind,
        stairs,
        facility,
        services,
        opening,
        (level ?? 1) + (place.tier === 'tower' ? 4 : 0),
      ),
  )

  return { stairs, mezzanine, ...plan }
}

function furnish(b: Building, entranceLevel = true, sharedStair?: StairBay) {
  if (b.upper && b.podium) {
    // Fit the shared stair to the narrower tower so the last podium flight
    // reaches an opening in the first tower slab.
    const stairs = stairBay(b.upper.place, b.place.height / b.levels, b.visit)

    const section = furnishSingle(b.podium, true, stairs),
      top = furnishSingle(b.upper, false, stairs)

    if (stairs) {
      section.floors[section.floors.length - 1].add(stairFlight(stairs, b.base))
      if (section.climber) section.climber.pose = stairWalk(stairs, b.levels)
    }

    for (const [i, layer] of top.floors.entries()) {
      layer.position.y = (b.podium.levels + i) * section.storey
      layer.name = 'Floor ' + (b.podium.levels + i + 1)
      section.cut.add(layer)
      section.floors.push(layer)
    }

    for (const guest of top.visitors)
      section.visitors.push({ ...guest, floor: guest.floor + b.podium.levels })

    return section
  }

  return furnishSingle(b, entranceLevel, sharedStair)
}

function furnishSingle(
  b: Building,
  entranceLevel: boolean,
  sharedStair?: StairBay,
) {
  const { place, base: z, roof, visit, entrance } = b,
    { rings } = place

  const kind = venueKind(place)
  const storey = (roof - z) / b.levels

  const upperWall = new Part()

  const section = new Part()

  const { stairs, mezzanine, ground, rooms, teachingLevel } =
    b.bedroomPlan ?? floorPlan(b, entranceLevel, sharedStair)

  const solidGround = new Part()

  if (stairs && entranceLevel) flatFace(solidGround, [stairs.hole], z, 'deck')

  for (const ring of rings)
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy)

      if (l < 0.02) continue

      const nx = (-dy / l) * 0.13,
        ny = (dx / l) * 0.13

      const door = ring === rings[0] && i === entrance?.edge ? entrance : null
      const spans = door ? wallSpans(door, l) : [[0, l]]

      for (const [index, [from, to]] of spans.entries()) {
        const wall = index === 1 ? upperWall : section

        const x1 = a[0] + (from * dx) / l,
          y1 = a[1] + (from * dy) / l

        const x2 = a[0] + (to * dx) / l,
          y2 = a[1] + (to * dy) / l

        wall.extrude(
          [
            [x1 + nx, y1 + ny, z],
            [x2 + nx, y2 + ny, z],
            [x2 - nx, y2 - ny, z],
            [x1 - nx, y1 - ny, z],
          ],
          [0, 0, 1],
        )
      }

      for (let s = 0.25; s < l - 0.4; s += 0.56) {
        const x = a[0] + (s * dx) / l,
          y = a[1] + (s * dy) / l

        const wall = door && Math.abs(s - door.pos) < 1.45 ? upperWall : section

        wall.seg(
          'detail',
          W(x - nx, y - ny, z + 1.02),
          W(x + nx + (dx / l) * 0.22, y + ny + (dy / l) * 0.22, z + 1.02),
        )
      }

      // Exposed slab edges and columns keep each level legible from the side.
      section.poly('body', [
        W(...a, z),
        W(...b, z),
        W(...b, z - 0.19),
        W(...a, z - 0.19),
      ])
      section.seg('line', W(...a, z - 0.19), W(...b, z - 0.19))
      section.seg('detail', W(...a, z + storey), W(...b, z + storey))
      for (let distance = 0; distance < l; distance += 7.2) {
        const x = a[0] + (distance * dx) / l,
          y = a[1] + (distance * dy) / l

        const wall =
          door && Math.abs(distance - door.pos) < 1.42 ? upperWall : section

        wall.box(x - 0.18, y - 0.18, z, 0.36, 0.36, storey)
      }
    }

  const cut = new Group(),
    floors: Group[] = [],
    visitors: SectionOccupant[] = [],
    teachers: SectionOccupant[] = []

  cut.name = 'cut'

  // Share geometry between levels with the same layout.
  let gallerySlab, galleryWall

  if (mezzanine) {
    const deck = new Part().put(section, 0, 0)
    const wall = new Part().put(upperWall, 0, 0)

    flatFace(deck, [...rings, mezzanine.hole], z, 'deck')
    trimOpening(wall, mezzanine.hole, z)
    gallerySlab = deck.build('storey')
    galleryWall = wall.build('upper-wall')
  }

  flatFace(section, stairs ? [...rings, stairs.hole] : rings, z, 'deck')
  if (stairs) trimOpening(upperWall, stairs.hole, z)

  const slab = section.build('storey')

  const closedWall = entrance || stairs ? upperWall.build('upper-wall') : null
  const flight = stairs ? stairFlight(stairs, z) : null

  const outfits = new Map<string, Group>()

  function occupantModel(kind: string, variant: number) {
    const key = kind + variant

    let outfit = outfits.get(key)

    if (!outfit) {
      outfit = buildCampusActor(kind, variant)
      outfits.set(key, outfit)
    }

    return outfit.clone()
  }

  let teachingRoom = ground.teachingRoom
  let drawingStudio
  const programmeRooms: Record<string, FloorFeature> = {}
  let staffNumber = 0
  const meetingRooms: Record<string, FloorFeature> = {}
  const computerLabs: Record<string, FloorFeature> = {}

  for (let floor = 0; floor < b.levels; floor++) {
    const layer = new Group()

    const { facility, room } = rooms[floor]

    const { kind: roomKind, furniture, beds, performers } = room

    if (room.programmeRoom)
      programmeRooms[floor + 1] = {
        level: floor + 1,
        corners: room.programmeRoom,
      }
    if (floor + 1 === teachingLevel) teachingRoom = room.teachingRoom
    if (facility === 'drawing-studio' && room.teachingRoom)
      drawingStudio = { level: floor + 1, corners: room.teachingRoom }

    for (const [number, corners] of Object.entries(room.meetingRooms))
      meetingRooms[number] = { level: floor + 1, corners }

    for (const [number, corners] of Object.entries(room.computerLabs))
      computerLabs[number] = { level: floor + 1, corners }

    layer.name = 'Floor ' + (floor + 1)
    layer.position.y = floor * storey

    const gallery = floor === 2 && mezzanine

    layer.add(
      gallery && gallerySlab ? gallerySlab : slab.clone(),
      furniture.clone(),
    )
    if ((floor || !entranceLevel) && closedWall)
      layer.add(gallery && galleryWall ? galleryWall : closedWall.clone())
    if (floor === 1 && mezzanine)
      layer.add(mezzanine.platform, mezzanine.fittings)
    if (gallery) layer.add(mezzanine.rail)
    if (!floor && visit) layer.add(visitTable(visit, z))
    if (!floor && stairs && entranceLevel)
      layer.add(solidGround.build('ground-slab'))
    if (flight && floor < b.levels - 1) layer.add(flight.clone())

    for (const group of seatingGroups<RoomSeat, ClassroomGroup>(room, floor)) {
      const cohort: ClassroomGroup = group
      const occupied = cohort.seats
      const schedule = cohort.walk && classroomSchedule(place, floor + 1)
      const people = floorSample(roomKind, occupied.length, cohort.walk)

      const lesson = cohort.instructor && {
        id: place.id + '-room-' + teachers.length,
        worldSeed: place.worldSeed,
        board: cohort.board,
        seats: [] as RoomSeat[],
      }

      for (let i = 0; i < people; i++) {
        const index =
          (Math.floor((i * occupied.length) / people) + floor * 7) %
          occupied.length

        const seat = occupied[index]

        lesson?.seats.push(seat)

        const guest = occupantModel('student', (floor + i) % studentOutfits)
        const animate = limbPose(guest)

        const drop = sittingDrop(seat[4])

        animate(0, false, true, false, false, drop)
        guest.position.set(seat[0], z + seat[3] - drop, seat[1])
        guest.rotation.y = -seat[2]
        layer.add(guest)

        const station = room.stations.get(seat)

        if (station?.deskTask === 'listeningAudio')
          guest.add(readerHeadphones())

        const bed = beds.get(seat)
        const studySeat = kind === 'class' ? (i + floor) % 4 === 0 : undefined

        const routine =
          bed &&
          bedsideRoute(
            seat,
            bed,
            b.residence?.atDesk([seat[0], seat[1]], floor + 1) ??
              roomHours(place, floor * people + i),
          )

        visitors.push({
          group: guest,
          seat,
          meal:
            station?.deskTask === 'eatingMeal' && !station.trip
              ? tableMeal(layer, seat, z, station.table)
              : undefined,
          moveTray:
            station?.trip?.task === 'returningTray'
              ? returnTray(layer, seat, station.trip, z)
              : undefined,
          turnPage:
            station?.spine && bookAtDesk(layer, station.spine, seat[2], z),
          lesson,
          deskIndex: i,
          deskTask: station?.deskTask,
          excursion: station?.trip && deskVisit(seat, station.trip),
          seatRank: ((i + floor) * 0.61803398875) % 1,
          roomKind,
          bed,
          routine,
          studySeat,
          classWalk:
            schedule &&
            cohort.walk?.(
              index,
              schedule,
              ((i + floor) % people) * 0.2,
              studySeat ?? false,
            ),
          animate,
          layer,
          floor: floor + 1,
        })
      }

      const lecturer = people ? cohort.instructor?.() : undefined

      schedule?.finish(lecturer?.path)
      if (lecturer) {
        const { seat, pose } = lecturer

        const teacher = occupantModel(
          'teacher',
          teachers.length % teacherOutfits,
        )

        teacher.position.set(seat[0], z + seat[3], seat[1])
        teacher.rotation.y = -seat[2]
        layer.add(teacher)
        teachers.push({
          name: '授课教师 ' + (teachers.length + 1),
          english: 'Instructor ' + (teachers.length + 1),
          kind: 'teacher',
          lesson,
          instructor: pose,
          drawChalk: lesson?.board ? chalkboard(layer, seat, z) : undefined,
          group: teacher,
          seat,
          animate: limbPose(teacher),
          layer,
          floor: floor + 1,
        })
      }
    }

    for (const [i, { seat, takeaway, specialty }] of room.counters.entries()) {
      const group = occupantModel('diningStaff', staffNumber % teacherOutfits)

      staffNumber++
      group.position.set(seat[0], z, seat[1])
      group.rotation.y = -seat[2]
      layer.add(group)
      visitors.push({
        name: '食堂工作人员 ' + staffNumber,
        english: 'Dining hall staff ' + staffNumber,
        counter: i + 1,
        takeaway,
        specialty,
        group,
        seat,
        animate: limbPose(group),
        layer,
        floor: floor + 1,
      })
    }

    const floorPerformers: IndoorActor[] =
      floor === 1 && mezzanine ? [...performers, mezzanine.shopper] : performers

    for (const [i, performer] of floorPerformers.entries()) {
      const group =
        performer.kind === 'student'
          ? occupantModel('student', i % studentOutfits)
          : buildCampusActor(performer.kind, i)

      if (performer.tableTennis) {
        if (performer.kind === 'ball') group.scale.setScalar(1 / 6)
        else {
          const paddle = new Part()

          paddle.box(-0.018, -0.016, -0.79, 0.036, 0.032, 0.15)
          paddle.cylY(0, -0.015, -0.85, 0.077, 0.03, 12, 'k')
          group.getObjectByName('armR')?.add(paddle.build('paddle'))
        }
      }

      const start = performer.play(0, simulationStartHour)

      if (performer.barbell) layer.add(performer.barbell)

      group.position.set(start.x, z + (start.altitude ?? start.z ?? 0), start.y)
      layer.add(group)
      visitors.push({
        ...performer,
        moveTray: performer.trayModel?.(layer, z, group),
        group,
        seat: [start.x, start.y, start.h, start.z ?? 0],
        animate: limbPose(group),
        layer,
        floor: floor + 1,
      })
    }

    cut.add(layer)
    floors.push(layer)
  }

  let climber = null

  if (stairs && entranceLevel) {
    const group = occupantModel('student', 1)

    cut.add(group)
    climber = {
      group,
      animate: limbPose(group),
      pose: stairWalk(stairs, b.levels),
    }
  }

  b.group.add(cut)

  return {
    cut,
    floors,
    teachingRoom,
    programmeRooms,
    drawingStudio,
    meetingRooms,
    computerLabs,
    lightTables: tableLightClock(floors, place),
    lightBedrooms: bedroomLightClock(b, floors, storey),
    kioskBay: ground.kioskBay,
    foodCounter: ground.foodCounter,
    shop: ground.shopCorners
      ? { level: 1, corners: ground.shopCorners }
      : mezzanine && { level: mezzanine.level, corners: mezzanine.corners },
    seats: ground.seats,
    services: ground.services,
    visitors,
    teachers,
    storey,
    stairs,
    climber,
    shown: 0,
    center: ground.seats[Math.floor(ground.seats.length / 2)] ?? place.center,
  }
}

export function openSection(b: Building, on: boolean) {
  if (!b.shell || exteriorOnly(b.place)) return
  if (on && !b.section) b.section = furnish(b)

  b.shell.visible = !on
  if (b.section) {
    b.section.cut.visible = on
    if (!on) displayFloor(b, 0)
  }
}
