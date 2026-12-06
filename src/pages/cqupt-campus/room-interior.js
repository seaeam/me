import {
  academicFloor,
  academicCommons,
  academicVisitor,
} from './academic-floor'
import { publicFloorZones } from './public-floor-zones'
import {
  academicAuditorium,
  yuhonglianFloor,
  yilunFloor,
} from './cultural-floors'
import { digitalLibraryFloor } from './digital-library-floor'
import { placeAdministrationFloor } from './administration-floor'
import { binhuAisle, furnishBinhuFloor } from './binhu-floor'
import { floorProgramme } from './floor-programmes'
import { placeTeachingWings, workshopClass } from './teaching-workshops'
import { pairedDesks, teamSeminar } from './academic-furnishings'
import { deskVisit, standingVisit } from './indoor-task'
import { placeFoodStreet } from './food-court'
import {
  arrangePublicHall,
  exhibitionBay,
  tutorialBay,
  serviceWindow,
  exhibitWorkshop,
} from './public-interior'
import { Group } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '../post/components/factory-yard/vendor/yard/world/interiors'
import { bench } from '../post/components/factory-yard/vendor/yard/world/ground'
import { bounds, contains } from './model'
import { besideStair } from './stairs'
import { byDoor, byVisitTable, diningChairOffset } from './visit-room'
import {
  furnishDorm,
  furnishSharedTableDorm,
  balconyHalls,
  furnishLoftDorm,
  placeBalconyRooms,
  hallRoomSizes,
  mingliRoomSizes,
  zhixingRooms,
} from './residence-room'
import { bayByLobby, serviceBay, serviceUser } from './common-facilities'
import { furnishSportsHall } from './sports-hall'
import { discussionRoom, teachingEquipment } from './smart-classroom'
import { shopFittings, shopCustomer } from './campus-shops'
import { marketEntrance, placeSupermarket } from './supermarket-floor'
import { conferenceRoom } from './meeting-room'
import { mediaLab } from './media-lab'
import { drawingStudio, studioPitch } from './drawing-studio'
import { openBook } from './book'
import { placeDiningZones, diningRoomRows } from './dining-zones'
import { officeBayKinds, publicOfficeBay } from './public-offices'
import { furnishLibrary, libraryFloor } from './library-bays'
import {
  workroom,
  canteenCounter,
  clinicalEquipment,
  mealSettings,
  trayReturn,
  bedsideSupplies,
  foyerNotices,
  warmupBay,
} from './room-equipment'
import { addTableLights } from './table-lighting'
import { lectureSupport, placeLectureHall } from './lecture-hall'
import { washroomBay } from './classroom-washroom'
import { classroomWalk, instructorWalk, rowExit } from './classroom-walk'

function desk(p, x, y, z = 0) {
  p.box(x - 0.7, y - 0.44, z + 0.72, 1.4, 0.7, 0.08)
  for (const dx of [-0.65, 0.56])
    for (const dy of [-0.39, 0.17]) p.box(x + dx, y + dy, z, 0.09, 0.09, 0.72)

  p.box(x - 0.23, y + 0.58, z + 0.4, 0.46, 0.44, 0.07)
  p.box(x - 0.21, y + 0.94, z, 0.42, 0.08, 0.84)
  p.box(x - 0.21, y + 0.58, z, 0.42, 0.08, 0.4)
}

function room(kind, w, d, capacity = 4, dormLayout) {
  const balcony = dormLayout === 'balcony'

  const parts = new Map(),
    seats = [],
    tasks = [],
    berths = []

  const exits = ['group-classroom', 'team-seminar'].includes(kind)
    ? new Map()
    : undefined

  let tableLight, treadHeight

  function piece(name) {
    if (!parts.has(name)) parts.set(name, new Part())

    return parts.get(name)
  }

  const x = -w / 2,
    y = -d / 2

  const classroom = [
    'class',
    'smart-classroom',
    'paired-class',
    'team-seminar',
    'group-classroom',
    'media-lab',
    'drawing-studio',
  ].includes(kind)

  if (
    classroom ||
    [
      'dorm',
      'home',
      'hotel',
      'lab',
      'office',
      'case-office',
      'meeting-room',
      'conference-room',
      'reading-room',
      'clinic',
    ].includes(kind)
  ) {
    const p = piece('partitions'),
      th = 0.12,
      h = 1.28

    p.box(x, y, 0, w, th, balcony ? 1.02 : h)
    p.box(x, y, 0, th, d, h)
    p.box(-x - th, y, 0, th, d, h)
    p.box(x, -y - th, 0, w * 0.5 - 0.62, th, h)
    p.box(0.62, -y - th, 0, w * 0.5 - 0.62, th, h)
  }
  if (kind === 'dorm') {
    const dorm =
      dormLayout === 'shared-table'
        ? furnishSharedTableDorm(piece, w, d)
        : balcony || dormLayout === 'loft'
          ? furnishLoftDorm(piece, w, d, capacity, balcony)
          : furnishDorm(piece, w, d, capacity)

    const materials = piece('study-materials')

    for (const [sx, sy, h] of dorm.seats) {
      const dx = Math.cos(h)

      materials.box(
        sx + dx * 0.77 - 0.095,
        sy - 0.14,
        dormLayout === 'shared-table' ? 0.81 : 0.8,
        0.19,
        0.28,
        0.024,
      )
      tasks.push({ deskTask: 'takingNotes' })
    }

    seats.push(...dorm.seats)
    berths.push(...dorm.berths)
  } else if (kind === 'home' || kind === 'hotel') {
    const beds = piece('beds')

    const hotel = kind === 'hotel'
    const width = hotel ? 0.98 : 1.4

    for (const offset of hotel ? [x + 0.26, -x - 1.23] : [x + 0.26]) {
      beds.box(offset, y + 0.3, 0, width, 2.1, 0.38)
      beds.box(offset + 0.03, y + 0.35, 0.38, width - 0.06, 1.99, 0.12, 'g')
      beds.box(offset + 0.13, y + 0.41, 0.5, width - 0.25, 0.32, 0.07)
      berths.push({
        foot: [offset + width / 2, y + 2.19, 0.5],
        beside: [offset + (offset < 0 ? width + 0.32 : -0.35), y + 1.97],
      })
    }

    if (hotel) {
      const rack = piece('luggage-rack')
      const side = -x - 0.84

      for (const offset of [0, 0.52])
        rack.box(side + offset, 0.75, 0, 0.06, 0.96, 0.48)

      for (let along = 0.78; along < 1.67; along += 0.2)
        rack.box(side, along, 0.48, 0.58, 0.1, 0.045)
    } else {
      const lounge = piece('living-room')
      const side = -x - 1.05

      lounge.box(side, y + 0.68, 0.15, 0.76, 1.55, 0.28, 'g')
      lounge.box(side + 0.6, y + 0.68, 0, 0.16, 1.55, 0.82)
      for (const dy of [0.68, 2.1]) lounge.box(side, y + dy, 0, 0.76, 0.13, 0.6)

      lounge.box(side - 0.95, y + 1.01, 0, 0.33, 0.66, 0.39)
    }

    bedsideSupplies(piece, d, hotel)

    const spine = openBook(piece('desk-book'), 0, 0.48, 0.8)

    tasks.push({ deskTask: 'turningPages', spine })
    desk(piece('study-desks'), 0, 0.32)
    seats.push([0, 1.12, -Math.PI / 2, 0, 0.47])
  } else if (kind === 'team-seminar') {
    teamSeminar(piece, w, d, seats, tasks, exits)
  } else if (kind === 'paired-class') {
    pairedDesks(piece, w, d, seats, tasks)
  } else if (kind === 'media-lab') {
    seats.push(...mediaLab(piece, w, d))
    tasks.push(...seats.map(() => ({ deskTask: 'typingNotes' })))
  } else if (kind === 'drawing-studio') {
    seats.push(...drawingStudio(piece, w, d))
    tasks.push(...seats.map(() => ({ deskTask: 'sketching' })))
  } else if (kind === 'group-classroom') {
    seats.push(...discussionRoom(piece, w, d, exits))
  } else if (classroom) {
    const p = piece('tiered-seating')

    p.box(x + 0.3, y + 0.22, 0, w - 0.6, 0.9, 0.18)
    p.box(-0.65, y + 0.56, 0.18, 1.3, 0.58, 0.92)

    if (kind === 'smart-classroom') teachingEquipment(piece, w, y)
    else p.box(x + 0.9, y + 0.24, 0.85, w - 1.8, 0.08, 1.14, 'g')

    const pitch = 1.55
    const going = 0.3
    const first = y + 1.55 - 0.26

    // After the last row, leave room for the descending treads and threshold.
    const rows = Math.floor(
        (d / 2 - first + going * 2 - 0.1) / (pitch + going),
      ),
      perBank = Math.floor((w / 2 - 1.55) / 0.86)

    for (let row = 0; row < rows; row++) {
      const height = row * 0.15,
        yy = y + 1.55 + row * pitch

      if (height) p.box(x + 0.22, yy - 0.26, 0, w - 0.44, pitch, height)

      for (const side of [-1, 1]) {
        const bank = perBank * 0.86,
          centre = side * (0.75 + bank / 2)

        p.box(centre - bank / 2, yy - 0.09, height + 0.7, bank, 0.34, 0.08)
        for (const leg of [-1, 1])
          p.box(
            centre + leg * (bank / 2 - 0.14),
            yy - 0.09,
            height,
            0.08,
            0.3,
            0.7,
          )

        for (let i = 0; i < perBank; i++) {
          const xx = centre - bank / 2 + (i + 0.5) * 0.86

          p.box(xx - 0.22, yy + 0.55, height, 0.44, 0.44, 0.44)
          p.box(xx - 0.22, yy + 0.94, height + 0.44, 0.44, 0.055, 0.37)
          if ((row + i) % 3 !== 1) {
            piece('course-notes').box(
              xx - 0.16,
              yy - 0.014,
              height + 0.78,
              0.32,
              0.24,
              0.016,
            )
            tasks[seats.length] = { deskTask: 'takingNotes' }
          }

          seats.push([xx, yy + 0.77, -Math.PI / 2, height, 0.44])
        }
      }
    }

    // The last tier steps back down to the corridor through the rear door.
    const rear = first + rows * pitch

    for (let i = 0; i < rows - 2; i++)
      p.box(-0.75, rear + i * going, 0, 1.5, going, (rows - 2 - i) * 0.15)

    const level = (v) =>
      0.15 *
      Math.max(
        0,
        v < rear
          ? Math.floor((v - first) / pitch)
          : rows - 2 - Math.floor((v - rear) / going),
      )

    treadHeight = (v) => {
      const before = level(v - 0.08),
        after = level(v + 0.08)

      if (before === after) return before

      const edge =
        v + 0.08 < rear
          ? first + Math.floor((v + 0.08 - first) / pitch) * pitch
          : rear + Math.floor((v + 0.08 - rear) / going) * going

      return before + ((after - before) * (v + 0.08 - edge)) / 0.16
    }
  } else if (kind === 'burger-counter') {
    // Ordering and collection share a counter. Behind it, the server can
    // move between the till and the preparation bench without crossing a queue.
    const counter = piece('serving-counter')

    counter.box(x + 0.28, -0.36, 0, w - 0.56, 0.72, 0.94)
    counter.box(x + 0.18, y + 0.13, 0, w - 0.36, 0.68, 0.88)

    const terminal = piece('order-terminal')

    terminal.box(-w * 0.26 - 0.14, -0.12, 0.94, 0.28, 0.24, 0.14)
    terminal.box(-w * 0.26 - 0.24, -0.05, 1.08, 0.48, 0.1, 0.31, 'g')

    const menus = piece('menu-boards')

    for (const dx of [-1.18, 0, 1.18]) {
      menus.box(dx - 0.035, y + 0.18, 0.88, 0.07, 0.07, 0.96)
      menus.box(dx - 0.55, y + 0.23, 1.51, 1.1, 0.06, 0.61, 'g')
    }

    tableLight = { kind: 'counter', y: 0, length: w - 0.6 }
  } else if (kind === 'counter' || kind === 'soup-counter') {
    tableLight = { kind: 'counter', y: y + 1.69, length: w - 0.6 }
    canteenCounter(piece, w, d, kind === 'soup-counter')
  } else if (kind === 'conference-room') {
    seats.push(...conferenceRoom(piece, w))
  } else if (kind === 'tray-return') {
    const spots = { dine: [] }

    dining(
      piece('dining-tables'),
      spots,
      -0.65,
      0,
      0,
      1.5,
      2,
      diningChairOffset,
    )
    for (const s of spots.dine) {
      seats.push([...s.at, s.h, 0])
      tasks.push({ deskTask: 'eatingMeal' })
    }

    mealSettings(piece, seats, seats[1])
    trayReturn(piece, w, seats, tasks)
  } else if (
    ['lunch', 'two-top', 'sharing-table', 'meeting-room'].includes(kind)
  ) {
    const meeting = kind === 'meeting-room'
    const patrons = { dine: [] }

    const tableSizes = {
      'two-top': [1.38, 2],
      'sharing-table': [3.4, 6],
      'meeting-room': [3.6, 8],
    }

    const [span, chairs] = tableSizes[kind] ?? [2.6, 4]
    const length = Math.min(w - 0.7, span)

    if (!meeting) tableLight = { kind: 'dining', y: 0, length }

    dining(
      piece(meeting ? 'meeting-table' : 'dining-tables'),
      patrons,
      0,
      0,
      0,
      length,
      chairs,
      diningChairOffset,
    )
    for (const s of patrons.dine) {
      seats.push([...s.at, s.h, 0])
      tasks.push({ deskTask: meeting ? 'takingNotes' : 'eatingMeal' })
      if (meeting)
        openBook(
          piece('meeting-papers'),
          s.at[0],
          Math.sign(s.at[1]) * 0.3,
          0.76,
        )
    }

    if (!meeting) mealSettings(piece, seats)
  } else if (
    [
      'reading',
      'reading-room',
      'e-resources',
      'periodicals',
      'catalogue',
      'carrels',
      'stacks',
    ].includes(kind) ||
    kind.startsWith('library-')
  ) {
    tableLight = furnishLibrary(kind, piece, desk, w, d, seats, tasks)
  } else if (kind === 'case-office') {
    const spots = { dine: [] }
    const p = piece('case-review-table')

    dining(p, spots, 0, -0.35, 0, Math.min(w - 1.4, 3.4), 4, 0.88)
    for (const person of spots.dine) {
      const [u, v] = person.at

      seats.push([u, v, person.h, 0, 0.45])
      tasks.push({ deskTask: 'takingNotes' })
      p.box(u - 0.2, -0.35 + Math.sign(v + 0.35) * 0.22, 0.76, 0.4, 0.21, 0.014)
    }
  } else if (kind === 'lab' || kind === 'office') {
    const p = piece(kind === 'lab' ? 'workbenches' : 'office-desks')

    for (const xx of [-w * 0.23, w * 0.23]) {
      desk(p, xx, -0.45)
      p.box(xx - 0.3, -0.65, 0.81, 0.6, 0.08, 0.42, 'g')
      seats.push([xx, 0.35, -Math.PI / 2, 0, 0.47])
    }

    p.box(x + 0.3, y + 0.3, 0, w - 0.6, 0.6, 0.9)
    workroom(kind, piece, w, d, seats, tasks)
  } else if (kind === 'clinic') {
    const couch = piece('exam-couches')
    const side = x + 0.32

    couch.box(side, y + 0.36, 0.63, 0.72, 1.9, 0.1, 'g')
    couch.box(side + 0.06, y + 0.42, 0.73, 0.6, 0.32, 0.06)
    for (const dy of [0.46, 2.04])
      couch.box(side + 0.09, y + dy, 0, 0.54, 0.09, 0.63)

    desk(piece('consultation-desks'), 0.94, -0.5)
    seats.push([0.94, 0.3, -Math.PI / 2, 0, 0.47])
    tasks.push(clinicalEquipment(piece, w, d, seats[0]))
  } else if (kind.startsWith('auditorium-')) {
    lectureSupport(kind, piece, desk, seats, tasks)
  } else if (kind === 'forms' || kind === 'signup') {
    serviceWindow(piece, desk, seats, tasks, kind === 'signup')
  } else if (officeBayKinds.has(kind)) {
    publicOfficeBay(kind, piece, desk, seats, tasks)
  } else if (kind === 'tutorial') {
    tutorialBay(piece, seats, tasks)
  } else if (kind === 'workshop') {
    exhibitWorkshop(piece, desk, seats, tasks)
  } else if (kind === 'exhibition') {
    exhibitionBay(piece, desk, seats, tasks)
  } else if (kind === 'clinic-reception') {
    const counter = piece('reception')

    counter.box(x + 0.4, y + 1.13, 0, w - 1.7, 0.62, 0.94)
    counter.box(x + 1, y + 1.25, 0.94, 0.4, 0.2, 0.12, 'g')
    bench(piece('waiting-bench'), 0, 0.95, 'n', 0)
    seats.push([0, 0.95, -Math.PI / 2, 0, 0.48, 1.2])
  } else {
    const p = piece(kind === 'gym' ? 'sports-benches' : 'benches')

    if (kind === 'notice-foyer') tasks.push(foyerNotices(piece, d))
    if (kind === 'gym') tasks.push(warmupBay(piece))

    bench(p, 0, 0.4, 's', 0)
    seats.push([0, 0.4, Math.PI / 2, 0, 0.48, 1.2])
  }

  return {
    parts,
    kind,
    tasks,
    seats,
    berths,
    tableLight,
    exits,
    treadHeight,
    board: kind === 'class' || kind === 'smart-classroom',
    instructor: classroom
      ? kind === 'paired-class' || kind === 'team-seminar'
        ? [-1.16, y + 0.87, 0, y + 1.14]
        : kind === 'group-classroom'
          ? [0, y + 3.45, 0, y + 3.45]
          : kind === 'media-lab'
            ? [x + 1.12, y + 0.58, 0, y + 0.58]
            : kind === 'drawing-studio'
              ? [-1.24, y + 1.02, 0, y + 1.52]
              : [-1.24, y + 0.72, 0.18, y + 1.25]
      : null,
    chairSpacing:
      kind === 'paired-class'
        ? 1.025
        : kind === 'media-lab'
          ? 1.08
          : kind === 'drawing-studio'
            ? studioPitch
            : 0.86,
    bedroom:
      kind === 'dorm' && seats.length
        ? { w, d, deskHeight: dormLayout === 'shared-table' ? 0.81 : 0.8 }
        : null,
  }
}

// A room module is rotated to the building's longest facade. Its perimeter,
// doorway and furniture must all fit inside the shell and avoid the stair bay.
export function roomInterior(
  b,
  kind,
  stairs,
  facility,
  services = [],
  opening,
  level = 1,
) {
  const { place, base, visit } = b
  const [outer, ...holes] = place.rings

  const edge = outer.slice(1).reduce(
    (best, p, i) => {
      const dx = p[0] - outer[i][0],
        dy = p[1] - outer[i][1],
        length = Math.hypot(dx, dy)

      return length > best.length ? { length, h: Math.atan2(dy, dx) } : best
    },
    { length: 0, h: 0 },
  )

  const h = edge.h,
    c = Math.cos(h),
    s = Math.sin(h)

  const origin = outer[0]

  const toWorld = (x, y) => [
    origin[0] + x * c - y * s,
    origin[1] + x * s + y * c,
  ]

  const cornersOf = (x, y, width, depth) => [
    toWorld(x - width / 2, y - depth / 2),
    toWorld(x + width / 2, y - depth / 2),
    toWorld(x + width / 2, y + depth / 2),
    toWorld(x - width / 2, y + depth / 2),
  ]

  const toLocal = (p) => [
    (p[0] - origin[0]) * c + (p[1] - origin[1]) * s,
    -(p[0] - origin[0]) * s + (p[1] - origin[1]) * c,
  ]

  const bnd = bounds(outer.map(toLocal))

  const walkable = (p) =>
    contains(p, outer) &&
    !holes.some((r) => contains(p, r)) &&
    !(stairs && besideStair(stairs, ...p))

  const publicProgram = {
    重庆邮电大学雨红莲: yuhonglianFloor,
    宜伦楼: yilunFloor,
    学术报告厅: academicAuditorium,
    数字图书馆: digitalLibraryFloor,
  }[place.name]

  // The smaller room fixtures use their compact bays. On the mapped wings
  // there is room for suites, their equipment and circulation all on one floor.
  const largePublic = publicProgram && bnd.maxX - bnd.minX >= 35
  const academic = academicFloor(place.name, level)

  const supermarket =
    place.name === '莘莘美食城' && kind === 'shop' && level === 1

  const doorway =
    visit ??
    (((academic || largePublic) && level === 1) || supermarket
      ? b.entrance
      : null)

  const good = (p) => walkable(p) && !(doorway && byDoor(doorway, ...p))

  const circuits = new Map()
  const bedrooms = []

  const placements = []

  const seats = [],
    beds = new Map(),
    stations = new Map(),
    players = []

  function addParts(parts, x, y, angle = h) {
    placements.push({ parts, middle: toWorld(x, y), angle })
  }

  function add(template, x, y, sign = 1) {
    const angle = sign === 1 ? h : h + Math.PI
    const point = (dx, dy) => toWorld(x + sign * dx, y + sign * dy)

    if (template.bedroom) {
      const [dx, dy, facing] = template.seats[0]

      bedrooms.push({
        ...template.bedroom,
        center: point(0, 0),
        angle,
        chair: point(dx, dy),
        facing: angle + facing,
      })
    }

    if (template.customer)
      players.push({
        ...template.customer(
          point,
          angle,
          place.id + ':' + x + ':' + y,
          place.worldSeed,
        ),
        orderWindow: counters.length + 1,
      })

    if (template.practice && !players.length)
      players.push(...template.practice(point, place, angle))

    if (template.tableLight) {
      const { kind, length, y: offset } = template.tableLight

      const key = kind + '/' + length

      if (!circuits.has(key)) circuits.set(key, { kind, length, positions: [] })

      circuits
        .get(key)
        .positions.push([...point(0, offset), Math.cos(angle), Math.sin(angle)])
    }

    addParts(template.parts, x, y, angle)

    for (const [
      i,
      [dx, dy, rot, z, surface = 0.45, aisleDistance],
    ] of template.seats.entries()) {
      const seat = [...point(dx, dy), rot + angle, z, surface, aisleDistance]

      seats.push(seat)

      const station = template.tasks?.[i]

      if (station) {
        const trip = station.trip

        stations.set(seat, {
          deskTask: station.deskTask,
          spine: station.spine && [
            ...point(station.spine[0], station.spine[1]),
            station.spine[2],
          ],
          trip: trip && {
            ...trip,
            stops: trip.stops.map(([u, v]) => point(u, v)),
            facing: angle + trip.facing,
          },
        })
      }

      const berth = template.berths[i]

      if (!berth) continue

      const [fx, fy, height] = berth.foot,
        [bx, by] = berth.beside

      const aisle = Math.sign(bx) * 0.76

      beds.set(seat, {
        foot: [...point(fx, fy), height],
        h: Math.PI / 2 + angle,
        approach: (
          berth.approach ?? [
            [aisle, dy],
            [aisle, by],
            [bx, by],
          ]
        ).map(([px, py]) => point(px, py)),
      })
    }
  }

  const sizes = kind === 'dorm' ? hallRoomSizes[place.name] : undefined

  const dormLayout =
    sizes &&
    (zhixingRooms[place.name]?.layout ??
      (balconyHalls[place.name]
        ? 'balcony'
        : mingliRoomSizes[place.name]
          ? 'loft'
          : undefined))

  const balcony = dormLayout === 'balcony'
  const loftDesks = balcony || dormLayout === 'loft'

  const w = loftDesks
      ? 4.8
      : sizes && dormLayout !== 'shared-table'
        ? 6.6
        : kind === 'class'
          ? 12.4
          : kind === 'lunch'
            ? 4.2
            : 5.2,
    d = loftDesks
      ? 6.9
      : sizes && dormLayout !== 'shared-table'
        ? 6.4
        : kind === 'class'
          ? 8.55
          : kind === 'lunch'
            ? 3.3
            : 4.8

  const sports = place.sportsFloors?.includes(kind)

  const diningPlan = kind === 'lunch' && diningRoomRows(place.name, level)
  const binhuUpper = place.name === '滨湖餐厅' && level > 1
  const reserved = binhuUpper ? [binhuAisle(bnd, level)] : []

  if (opening) {
    const { minX, maxX, minY, maxY } = bounds(opening.map(toLocal))

    reserved.push({
      x: (minX + maxX) / 2,
      y: (minY + maxY) / 2,
      w: maxX - minX,
      d: maxY - minY,
    })
  }

  const placed = []
  const serviceUsers = []

  const fits = (x, y, ww, dd, spacing = sports ? 1.5 : 0) => {
    if (
      reserved.some(
        (r) =>
          Math.abs(x - r.x) < (ww + r.w) / 2 + 0.12 &&
          Math.abs(y - r.y) < (dd + r.d) / 2 + 0.12,
      )
    )
      return false

    const nx = spacing ? Math.ceil(ww / spacing) : 4
    const ny = spacing ? Math.ceil(dd / spacing) : 4

    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= ny; j++)
        if (!good(toWorld(x + ww * (i / nx - 0.5), y + dd * (j / ny - 0.5))))
          return false

    return true
  }

  let kioskBay, shopCorners

  for (const type of facility === 'shop' ? ['shop', ...services] : services) {
    const shop = type === 'shop'

    const shopWidth = kind === 'shop' ? 8.4 : 4.8

    const bay = shop
      ? {
          w: shopWidth,
          d: shopWidth,
          parts: [
            [
              'convenience-store',
              supermarket
                ? marketEntrance(shopWidth)
                : shopFittings(shopWidth, shopWidth),
            ],
          ],
        }
      : serviceBay(type)

    const { w, d } = bay
    let spot

    const nearDoor = type === 'student-kiosk' || shop

    const lobby = supermarket && shop ? doorway : visit

    if (nearDoor && lobby) {
      const foyer = toLocal(lobby.local(0, 1.4))

      const turns = [-3.4, 3.4].map((side) => toLocal(lobby.local(side, 1.4)))

      spot = bayByLobby(
        foyer,
        w,
        fits,
        (x, y) => {
          const p = toWorld(x, y)

          return (
            walkable(p) &&
            !byVisitTable(lobby, ...p) &&
            !reserved.some(
              (r) => Math.abs(x - r.x) < r.w / 2 && Math.abs(y - r.y) < r.d / 2,
            )
          )
        },
        turns,
        shop ? w / 2 + 0.75 : w / 4,
      )
      if (!spot) continue

      reserved.push(...spot.aisle)
    }

    // Start at opposite ends of the outer wall. The existing door, stair and
    // courtyard tests apply to the entire bay, including its approach.
    for (
      let y = bnd.minY + 0.3 + d / 2;
      !spot && y < bnd.maxY - d / 2;
      y += 0.8
    ) {
      for (
        let offset = 0.3 + w / 2;
        offset < bnd.maxX - bnd.minX - w / 2;
        offset += 0.8
      ) {
        const x = type === 'laundry' ? bnd.maxX - offset : bnd.minX + offset

        if (!fits(x, y, w, d)) continue

        spot = { x, y, w, d }
        break
      }
    }

    if (!spot) continue

    if (nearDoor) {
      const cosine = Math.cos(spot.angle ?? 0),
        sine = Math.sin(spot.angle ?? 0)

      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([u, v]) =>
        toWorld(
          spot.x + (u * cosine * w - v * sine * d) / 2,
          spot.y + (u * sine * w + v * cosine * d) / 2,
        ),
      )

      if (shop) shopCorners = corners
      else kioskBay = corners
    }

    const bearing = h + (spot.angle ?? 0)

    const user = serviceUser(type, toWorld(spot.x, spot.y), bearing)

    if (user) serviceUsers.push(user)

    if (shop) players.push(shopCustomer(toWorld(spot.x, spot.y), bearing, w, d))

    addParts(bay.parts, spot.x, spot.y, bearing)
    reserved.push(spot)
    if (!shop) placed.push(type)
  }

  const grouping4301 = place.name === '第四教学楼' && level === 3
  const computerLabs = {}
  const labNumbers = facility === 'media-lab' ? place.computerLabs : null
  const taken = []
  const classrooms = []
  let washroomPlaced = false
  const counters = []

  const forum = facility === 'yifu-forum'
  // Put the illustrated forum in the rounded west wing of the mapped outline.
  const west = forum && outer.reduce((a, b) => (a[0] < b[0] ? a : b))
  const arc = west && bounds(outer.filter(([x]) => x < west[0] + 8))
  const wing = arc && [west[0] + 12, (arc.minY + arc.maxY) / 2]

  const hallDoor = wing
    ? [wing[0] + 8, wing[1]]
    : (visit?.door ?? b.entrance?.door ?? origin)

  const auditorium = place.name === '学术报告厅'

  const lecture =
    forum || facility === 'lecture-hall' || (auditorium && level === 1)

  const hall = lecture
    ? placeLectureHall(
        bnd,
        fits,
        toWorld,
        hallDoor,
        h,
        base,
        wing,
        auditorium
          ? [
              [16, 21],
              [13.5, 18.5],
              [12.8, 16],
              [12, 16],
              [11, 14],
              [9, 12],
              [8.4, 10.8],
            ]
          : undefined,
        place.worldSeed,
      )
    : null

  if (hall) reserved.push(hall.reserved)

  let programmeBay
  const workshops = []
  let teachingRoom = hall?.corners
  let foodCounter
  let serviceY

  const foodStreet = facility === 'food-street'

  if (foodStreet) {
    placeFoodStreet(bnd, fits, add, toWorld, h, reserved, counters)
  } else if (kind === 'lunch') {
    const width = 5.2
    const depth = 3.2
    const unitDepth = 5.4

    const outlets = ['counter', 'soup-counter'].map((type) =>
      room(type, width, depth),
    )

    const studyDining = binhuUpper && level === 3

    const wide =
      bnd.maxY - bnd.minY > 34 &&
      !studyDining &&
      !(place.name === '大学城食堂' && level === 3)

    const endOfService = studyDining
      ? bnd.minX + (bnd.maxX - bnd.minX) * 0.65
      : bnd.maxX

    for (const sign of wide ? [1, -1] : [1]) {
      const edge = sign > 0 ? bnd.minY : bnd.maxY

      for (let x = bnd.minX + 3; x < endOfService - 2.8; x += 5.6) {
        // Find the wall independently at each bay; a curved wing may taper to
        // a single counter in its very first row and widen into a full hall.
        for (
          let offset = 2;
          offset < (bnd.maxY - bnd.minY) / 2;
          offset += 0.9
        ) {
          const y = edge + sign * offset
          const lane = y + sign * 1.15

          if (!fits(x, lane, width, depth + 2.3, 0.75)) continue

          const centre = y + (sign * (unitDepth - depth)) / 2

          const outlet =
            facility === 'burger-counter' &&
            !foodCounter &&
            fits(x, centre, width, unitDepth, 0.8)

          const bearing = sign > 0 ? h : h + Math.PI
          const point = (u, v) => toWorld(x + sign * u, y + sign * v)

          if (outlet) {
            add(room(facility, width, unitDepth), x, centre, sign)
            foodCounter = {
              level: 1,
              corners: cornersOf(x, centre, width, unitDepth),
            }
          } else {
            add(outlets[counters.length % outlets.length], x, y, sign)
            if (counters.length % 3 === 0)
              players.push({
                ...standingVisit(
                  [point(-1.28, 1.15), point(1.18, 1.15)],
                  [bearing - Math.PI / 2, bearing - Math.PI / 2],
                  ['orderingAtStall', 'collectingMeal'],
                  (counters.length % 7) * 0.8,
                ),
                orderWindow: counters.length + 1,
                roomKind: 'lunch',
                seatRank: 0.12 + (counters.length % 4) * 0.18,
              })
          }

          reserved.push({ x, y: lane, w: width, d: depth + 2.3 })
          counters.push({
            seat: [
              ...toWorld(x, outlet ? centre - sign * 1.03 : y - sign * 0.92),
              bearing + Math.PI / 2,
              0,
            ],
            takeaway: outlet,
          })
          if (!wide) serviceY = Math.min(serviceY ?? y, y)

          break
        }
      }
    }
  }

  if (kind === 'lunch' || kind === 'shop') {
    const shopFront =
      shopCorners &&
      toLocal([
        (shopCorners[2][0] + shopCorners[3][0]) / 2,
        (shopCorners[2][1] + shopCorners[3][1]) / 2,
      ])

    programmeBay = placeDiningZones(place, level, {
      bounds: bnd,
      fits,
      add,
      toWorld,
      angle: h,
      reserved,
      people: players,
      shopFront,
    })
  }

  if (supermarket)
    placeSupermarket({
      bounds: bnd,
      doorY: doorway ? toLocal(doorway.door)[1] : bnd.maxY,
      fits,
      addParts,
      reserved,
      angle: h,
      toWorld,
      people: players,
    })

  const meetingRooms = {}

  if (facility === 'yifu-meetings') {
    for (const [number, type, width, depth] of [
      [205, 'conference-room', 12, 8.5],
      [211, 'meeting-room', 7.6, 5.8],
    ]) {
      for (
        let y = bnd.minY + depth / 2 + 1;
        y < bnd.maxY - depth / 2 && !meetingRooms[number];
        y += 1
      ) {
        for (
          let x = bnd.minX + width / 2 + 1;
          x < bnd.maxX - width / 2;
          x += 1
        ) {
          if (!fits(x, y, width + 1, depth + 1.4, 1)) continue

          add(room(type, width, depth), x, y)
          meetingRooms[number] = cornersOf(x, y, width, depth)
          reserved.push({ x, y, w: width + 1, d: depth + 1.4 })
          break
        }
      }
    }
  }

  function furnishRows(rooms, w, d, dx, dy, limit = Infinity) {
    for (
      let y =
        (serviceY ?? bnd.minY) + (serviceY === undefined ? 0.45 : 2.9) + d / 2;
      y < bnd.maxY - d / 2 - 0.29;
      y += dy
    )
      for (
        let x = bnd.minX + 0.45 + w / 2;
        x < bnd.maxX - w / 2 - 0.29;
        x += dx
      ) {
        if (
          taken.some(
            (r) =>
              Math.abs(x - r.x) < (w + r.w) / 2 + 0.34 &&
              Math.abs(y - r.y) < (d + r.d) / 2 + 1.27,
          )
        )
          continue
        // Reserve the full classroom threshold in the narrower teaching wings.
        if (academic ? !fits(x, y + 0.65, w, d + 1.3, 0.75) : !fits(x, y, w, d))
          continue

        let layout = rooms[taken.length % rooms.length]

        if (kind === 'foyer' && taken.length === 1)
          layout = room('notice-foyer', w, d)
        if (kind === 'lunch' && taken.length === 1)
          layout = room('tray-return', w, d)

        if (
          facility &&
          kind !== 'lunch' &&
          facility !== 'shop' &&
          facility !== 'yifu-meetings' &&
          !lecture &&
          taken.length < (labNumbers?.length ?? 1) &&
          (facility !== 'group-classroom' || w >= 12.4)
        ) {
          layout = room(facility, w, d)
          if (kind === 'class') {
            const corners = cornersOf(x, y, w, d)

            teachingRoom ??= corners
            if (labNumbers) computerLabs[labNumbers[taken.length]] = corners
          }
        }

        if (grouping4301 && !taken.length && w >= 12.4)
          layout = room('group-classroom', w, d)

        const start = seats.length

        add(layout, x, y)
        if (kind === 'class' && !layout.instructor && layout.seats.length) {
          const seat = seats[start]
          const station = stations.get(seat)
          const trip = station?.trip && deskVisit(seat, station.trip)
          const activity = layout.kind === 'lab' ? 'lab' : 'office'

          players.push({
            kind: 'student',
            roomKind: activity,
            seatRank: 0.35,
            seatHeight: seat[4],
            play(time) {
              const phase = ((((time + start) % 32) + 32) % 32) / 32

              return (
                trip?.({ phase, action: activity }, 32) ?? {
                  x: seat[0],
                  y: seat[1],
                  h: seat[2],
                  seated: true,
                  activity,
                  detail: station?.deskTask,
                }
              )
            },
          })
        }
        if (kind === 'class' && layout.instructor) {
          const rear = y + d / 2
          const bay = { x: x + 0.68, y: rear + 1.54, w: 3.06, d: 2.86 }

          const washroom =
            !washroomPlaced &&
            fits(bay.x, bay.y, bay.w, bay.d, 0.65) &&
            !taken.some(
              (r) =>
                Math.abs(bay.x - r.x) < (bay.w + r.w) / 2 + 0.15 &&
                Math.abs(bay.y - r.y) < (bay.d + r.d) / 2 + 0.15,
            )

          if (washroom) {
            addParts(washroomBay(), x, rear)
            reserved.push(bay)
            washroomPlaced = true
          }

          classrooms.push({
            board: layout.board,
            seats: seats.slice(start),
            instructor() {
              return instructorWalk(
                layout.instructor,
                d,
                (u, v) => toWorld(x + u, y + v),
                h,
                layout.treadHeight,
              )
            },
            walk(index, schedule, earliest, studySeat) {
              const seat = layout.seats[index]

              const turns =
                layout.exits?.get(seat) ?? rowExit(seat, layout.chairSpacing)

              return classroomWalk(
                seat,
                turns,
                {
                  depth: d,
                  washroom,
                  world: (u, v) => toWorld(x + u, y + v),
                  bearing: h,
                  floorHeight: layout.treadHeight,
                },
                schedule,
                earliest,
                studySeat,
              )
            },
          })
        }

        taken.push({ x, y, w, d })
        if (taken.length >= limit) return
      }
  }

  if (academic) {
    const { width, depth, rooms } = academic
    const layouts = rooms.map((type) => room(type, width, depth))

    if (kind === 'class' && (facility || grouping4301))
      furnishRows(layouts, width, depth, 1.35, 1.25, labNumbers?.length ?? 1)

    for (const bay of taken)
      reserved.push({ ...bay, d: bay.d + 1.4, y: bay.y + 0.7 })

    const commons = academicCommons(
      academic.commons,
      bnd,
      fits,
      toLocal(b.entrance?.door ?? visit?.door ?? origin),
      level,
      addParts,
      reserved,
    )

    const colleague = academicVisitor(academic.commons, commons, toWorld, h)

    if (colleague) players.push(colleague)

    const programme = floorProgramme(place.name, level)

    if (programme) {
      programmeBay = placeTeachingWings(programme[0], level, place.name, {
        bounds: bnd,
        fits,
        add(layout, x, y, depth) {
          const start = seats.length

          add(layout, x, y)
          if (kind === 'class' && layout.seats.length) {
            const world = (dx, dy) => toWorld(x + dx, y + dy)

            workshops.push(
              workshopClass(layout.seats, seats.slice(start), {
                depth,
                world,
                bearing: h,
              }),
            )
          }
        },
        reserved,
      })
    }

    furnishRows(layouts, width, depth, width + 1.8, depth + 3.2)
    // In a courtyard wing the facade may be narrower than the large modules.
    // Keep the primary wing's corridors clear when fitting smaller rooms.
    if (kind === 'class') {
      const sw = 7.7,
        sd = 6.35

      const small = rooms.map((type) => room(type, sw, sd))

      furnishRows(small, sw, sd, sw + 1.6, sd + 2.7)
      if (taken.length < 3) furnishRows(small, sw, sd, 1.45, 1.25)
    }
  } else if (place.id === 'new-administration-building') {
    placeAdministrationFloor(level, {
      bounds: bnd,
      fits,
      add,
      room,
      toWorld,
      heading: h,
      people: players,
    })
  } else if (largePublic) {
    if (hall) {
      for (const [index, seat] of hall.audience.entries()) {
        seats.push(seat)
        stations.set(seat, {
          deskTask: index % 3 ? 'listeningToTalk' : 'takingNotes',
        })
      }
    }

    programmeBay = publicProgram(
      level,
      publicFloorZones({
        bounds: bnd,
        fits,
        add,
        room,
        toWorld,
        h,
        reserved,
        players,
        kind,
        door: toLocal(visit?.door ?? b.entrance?.door ?? origin),
      }),
      hall,
      players,
    )
  } else if (auditorium) {
    if (hall) seats.push(...hall.audience)

    const uses =
      level === 1
        ? ['auditorium-reception', 'auditorium-storage']
        : level === 2
          ? [
              'auditorium-seminar',
              'auditorium-discussion',
              'auditorium-seminar',
              'auditorium-reception',
            ]
          : [
              'auditorium-control',
              'auditorium-rehearsal',
              'auditorium-storage',
              'auditorium-rehearsal',
            ]

    arrangePublicHall(
      bnd,
      fits,
      toLocal(visit?.door ?? origin),
      uses,
      room,
      add,
    )
  } else if (sports) furnishSportsHall(kind, bnd, fits, add)
  else if (place.name === '重庆邮电大学雨红莲') {
    arrangePublicHall(
      bnd,
      fits,
      toLocal(visit?.door ?? origin),
      facility === 'event-exhibit'
        ? ['exhibition', 'signup', 'exhibition', 'signup']
        : ['workshop', 'mounting', 'workshop'],
      room,
      add,
    )
  } else if (kind === 'foyer' && !facility) {
    const layouts =
      place.name === '综合服务中心'
        ? ['forms', 'notice-foyer', 'forms', 'foyer']
        : ['foyer', 'notice-foyer', 'foyer']

    arrangePublicHall(
      bnd,
      fits,
      toLocal(visit?.door ?? origin),
      layouts,
      room,
      add,
    )
  } else if (place.name === '宜伦楼') {
    const layouts =
      facility === 'tutorial-reception'
        ? ['tutorial', 'notice-foyer', 'office', 'tutorial']
        : level === 3
          ? ['faculty-office', 'office', 'faculty-office', 'tutorial']
          : [
              'modelling',
              'tutorial',
              'office',
              'modelling',
              'office',
              'tutorial',
            ]

    arrangePublicHall(
      bnd,
      fits,
      toLocal(visit?.door ?? origin),
      layouts,
      room,
      add,
    )
  } else if (kind === 'reading') {
    const entrance = visit
      ? toLocal(visit.door)
      : [(bnd.maxX + bnd.minX) / 2, bnd.maxY]

    players.push(
      ...libraryFloor(
        bnd,
        w,
        d,
        fits,
        entrance,
        room,
        add,
        toWorld,
        h,
        place.name === '数字图书馆',
        level,
      ),
    )
  } else if (binhuUpper) {
    // The compact dining area beside the serving windows remains open on the
    // study floor, including in a small footprint with little room for wings.
    furnishRows([room('lunch', w, d)], w, d, 1.1, 1.05, 2)
    for (const r of taken) reserved.push({ ...r, w: r.w + 1, d: r.d + 1 })

    furnishBinhuFloor(
      level,
      bnd,
      fits,
      (x, y) => contains(toWorld(x, y), outer),
      add,
      reserved,
    )
  } else if (diningPlan) {
    const { layout, w, d, dx, dy } = diningPlan

    // A compact return station shares the serving edge with the first small tables.
    furnishRows([room('lunch', 4.2, 3.3)], 4.2, 3.3, 1.4, 1.25, 2)
    furnishRows([layout], w, d, dx, dy)
  } else if (kind !== 'shop' && !foodStreet) {
    const templates =
      kind === 'lunch'
        ? ['lunch', 'two-top', 'lunch', 'sharing-table', 'two-top'].map(
            (type) => room(type, w, d),
          )
        : (sizes ?? [4]).map((size) => room(kind, w, d, size, dormLayout))

    if (balcony) {
      placeBalconyRooms(
        place.rings.map((r) => r.map(toLocal)),
        w,
        d,
        fits,
        (x, y, sign) => add(templates[0], x, y, sign),
      )
    } else {
      const diningAisle = kind === 'lunch' ? 1.35 : 0.38

      furnishRows(templates, w, d, w + diningAisle, d + 1.6)
      // End walls and entrance facilities can offset a whole row on a narrow wing.
      if (dormLayout) furnishRows(templates, w, d, 0.8, 0.8)
    }
  }
  if (kind === 'class' && !auditorium && !academic)
    furnishRows([room(kind, 7.7, 6.35)], 7.7, 6.35, 1.65, 1.6)
  // Narrow wings can still accommodate a bench even when a full room cannot fit.
  if (!seats.length && kind !== 'shop') {
    const small = room('foyer', 3, 2)

    for (let y = bnd.minY + 1.2; y < bnd.maxY - 1; y += 2.4)
      for (let x = bnd.minX + 1.7; x < bnd.maxX - 1.5; x += 3.6)
        if (fits(x, y, 3, 2)) add(small, x, y)
  }

  let furniture

  function buildFurniture() {
    const combined = new Map()

    for (const { parts, middle, angle } of placements)
      for (const [name, part] of parts) {
        if (!combined.has(name)) combined.set(name, new Part())

        combined.get(name).put(part, ...middle, angle, base)
      }

    placements.length = 0

    const group = new Group()

    group.name = 'inside'
    if (hall) group.add(hall.group)

    addTableLights(group, circuits, base, (b.roof - base) / b.levels || 3.2)
    for (const [name, part] of combined) group.add(part.build(name))

    return group
  }

  return {
    kind,
    get furniture() {
      return (furniture ??= buildFurniture())
    },
    bedrooms,
    stations,
    seats,
    beds,
    performers: [...players, ...(hall?.participants ?? []), ...serviceUsers],
    counters,
    services: placed,
    kioskBay,
    foodCounter,
    shopCorners,
    teachingRoom,
    workshops,
    programmeRoom:
      programmeBay &&
      cornersOf(programmeBay.x, programmeBay.y, programmeBay.w, programmeBay.d),
    meetingRooms,
    computerLabs,
    classrooms,
  }
}
