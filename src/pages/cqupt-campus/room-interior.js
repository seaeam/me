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
import { bayByLobby, serviceBay } from './common-facilities'
import { furnishSportsHall } from './sports-hall'
import { discussionRoom, teachingEquipment } from './smart-classroom'
import { shopFittings } from './campus-shops'
import { conferenceRoom } from './meeting-room'
import { mediaLab } from './media-lab'
import { drawingStudio, studioPitch } from './drawing-studio'
import { addTableLights } from './table-lighting'
import { placeLectureHall } from './lecture-hall'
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
    berths = []

  const exits = kind === 'group-classroom' ? new Map() : undefined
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

    desk(piece('study-desks'), 0, 0.32)
    seats.push([0, 1.12, -Math.PI / 2, 0, 0.47])
  } else if (kind === 'media-lab') {
    seats.push(...mediaLab(piece, w, d))
  } else if (kind === 'drawing-studio') {
    seats.push(...drawingStudio(piece, w, d))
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
  } else if (kind === 'counter') {
    const p = piece('serving-counter')

    tableLight = { kind: 'counter', y: y + 1.69, length: w - 0.6 }

    p.box(x + 0.3, y + 1.3, 0, w - 0.6, 0.78, 0.94)
    for (let dx = x + 0.6; dx < -x - 0.6; dx += 0.84)
      p.box(dx, y + 1.4, 0.94, 0.57, 0.51, 0.075, 'k')

    p.box(x + 0.34, y + 2.18, 0.98, w - 0.68, 0.07, 0.44, 'g')
  } else if (kind === 'conference-room') {
    seats.push(...conferenceRoom(piece, w))
  } else if (kind === 'lunch' || kind === 'meeting-room') {
    const meeting = kind === 'meeting-room'
    const patrons = { dine: [] }
    const length = Math.min(w - 1, meeting ? 3.6 : 2.6)

    if (!meeting) tableLight = { kind: 'dining', y: 0, length }

    dining(
      piece(meeting ? 'meeting-table' : 'dining-tables'),
      patrons,
      0,
      0,
      0,
      length,
      meeting ? 8 : 4,
      diningChairOffset,
    )
    for (const s of patrons.dine) seats.push([...s.at, s.h, 0])
  } else if (kind === 'reading' || kind === 'reading-room') {
    const shelf = piece('shelves')

    for (const h of [0.08, 0.55, 1.02, 1.49, 1.96])
      shelf.box(x + 0.35, y + 0.35, h, w - 0.7, 0.55, 0.06)

    for (const xx of [x + 0.35, -x - 0.42])
      shelf.box(xx, y + 0.35, 0, 0.07, 0.55, 2.05)

    for (let xx = x + 0.55; xx < -x - 0.6; xx += 0.24)
      for (let h = 0.14; h < 1.8; h += 0.47)
        shelf.box(xx, y + 0.42, h, 0.17, 0.36, 0.29, 'k')

    const desks = piece('reading-desks')

    if (kind === 'reading') {
      const readers = { dine: [] }
      const length = w - 2.6
      const middle = 0.72

      tableLight = { kind: 'reading', y: middle, length }

      dining(desks, readers, 0, middle, 0, length, 4, diningChairOffset)
      for (const {
        at: [xx, yy],
        h,
      } of readers.dine) {
        seats.push([xx, yy, h, 0])

        const bookY = middle + Math.sign(yy - middle) * 0.28

        desks.box(xx - 0.2, bookY - 0.135, 0.76, 0.4, 0.27, 0.025, 'k')
        for (const dx of [-0.185, 0.008])
          desks.box(xx + dx, bookY - 0.125, 0.785, 0.177, 0.25, 0.015)
      }
    } else {
      desk(desks, 0, 0.25)
      seats.push([0, 1.05, -Math.PI / 2, 0, 0.47])
    }
  } else if (kind === 'lab' || kind === 'office') {
    const p = piece(kind === 'lab' ? 'workbenches' : 'office-desks')

    for (const xx of [-w * 0.23, w * 0.23]) {
      desk(p, xx, -0.45)
      p.box(xx - 0.3, -0.65, 0.81, 0.6, 0.08, 0.42, 'g')
      seats.push([xx, 0.35, -Math.PI / 2, 0, 0.47])
    }

    p.box(x + 0.3, y + 0.3, 0, w - 0.6, 0.6, 0.9)
  } else if (kind === 'clinic') {
    const couch = piece('exam-couches')
    const side = x + 0.32

    couch.box(side, y + 0.36, 0.63, 0.72, 1.9, 0.1, 'g')
    couch.box(side + 0.06, y + 0.42, 0.73, 0.6, 0.32, 0.06)
    for (const dy of [0.46, 2.04])
      couch.box(side + 0.09, y + dy, 0, 0.54, 0.09, 0.63)

    desk(piece('consultation-desks'), 0.94, -0.5)
    seats.push([0.94, 0.3, -Math.PI / 2, 0, 0.47])
  } else if (kind === 'clinic-reception') {
    const counter = piece('reception')

    counter.box(x + 0.4, y + 1.13, 0, w - 1.7, 0.62, 0.94)
    counter.box(x + 1, y + 1.25, 0.94, 0.4, 0.2, 0.12, 'g')
    bench(piece('waiting-bench'), 0, 0.95, 'n', 0)
    seats.push([0, 0.95, -Math.PI / 2, 0, 0.48, 1.2])
  } else {
    const p = piece(kind === 'gym' ? 'sports-benches' : 'benches')

    bench(p, 0, 0.4, 's', 0)
    seats.push([0, 0.4, Math.PI / 2, 0, 0.48, 1.2])
  }

  return {
    parts,
    seats,
    berths,
    tableLight,
    exits,
    treadHeight,
    instructor: classroom
      ? kind === 'group-classroom'
        ? [0, y + 3.45, 0, y + 3.45]
        : kind === 'media-lab'
          ? [x + 1.12, y + 0.58, 0, y + 0.58]
          : kind === 'drawing-studio'
            ? [-1.24, y + 1.02, 0, y + 1.52]
            : [-1.24, y + 0.72, 0.18, y + 1.25]
      : null,
    chairSpacing:
      kind === 'media-lab'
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

  const good = (p) => walkable(p) && !(visit && byDoor(visit, ...p))

  const circuits = new Map()
  const bedrooms = []

  const placements = []

  const seats = [],
    beds = new Map(),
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

    if (template.practice && !players.length)
      players.push(...template.practice(point, place, angle))

    if (template.tableLight) {
      const { kind, length, y: offset } = template.tableLight

      if (!circuits.has(kind)) circuits.set(kind, { length, positions: [] })

      circuits
        .get(kind)
        .positions.push([...point(0, offset), Math.cos(angle), Math.sin(angle)])
    }

    addParts(template.parts, x, y, angle)

    for (const [
      i,
      [dx, dy, rot, z, surface = 0.45, aisleDistance],
    ] of template.seats.entries()) {
      const seat = [...point(dx, dy), rot + angle, z, surface, aisleDistance]

      seats.push(seat)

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

  const reserved = []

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
          parts: [['convenience-store', shopFittings(shopWidth, shopWidth)]],
        }
      : serviceBay(type)

    const { w, d } = bay
    let spot

    const nearDoor = type === 'student-kiosk' || shop

    if (nearDoor && visit) {
      const foyer = toLocal(visit.local(0, 1.4))

      const turns = [-3.4, 3.4].map((side) => toLocal(visit.local(side, 1.4)))

      spot = bayByLobby(
        foyer,
        w,
        fits,
        (x, y) => {
          const p = toWorld(x, y)

          return (
            walkable(p) &&
            !byVisitTable(visit, ...p) &&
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

    addParts(bay.parts, spot.x, spot.y, h + (spot.angle ?? 0))
    reserved.push(spot)
    if (!shop) placed.push(type)
  }

  const computerLabs = {}
  const labNumbers = facility === 'media-lab' ? place.computerLabs : null
  const taken = []
  const classrooms = []
  const counters = []

  const forum = facility === 'yifu-forum'
  // Put the illustrated forum in the rounded west wing of the mapped outline.
  const west = forum && outer.reduce((a, b) => (a[0] < b[0] ? a : b))
  const arc = west && bounds(outer.filter(([x]) => x < west[0] + 8))
  const wing = arc && [west[0] + 12, (arc.minY + arc.maxY) / 2]
  const hallDoor = wing ? [wing[0] + 8, wing[1]] : (visit?.door ?? origin)
  const lecture = forum || facility === 'lecture-hall'

  const hall = lecture
    ? placeLectureHall(bnd, fits, toWorld, hallDoor, h, base, wing)
    : null

  if (hall) reserved.push(hall.reserved)

  let teachingRoom = hall?.corners
  let foodCounter
  let serviceY

  if (kind === 'lunch') {
    const width = 5.2
    const depth = 3.2
    const unitDepth = 5.4
    const counter = room('counter', width, depth)

    for (
      let y = bnd.minY + 0.4 + depth / 2;
      y < bnd.maxY - depth / 2 && serviceY === undefined;
      y += 1.2
    )
      for (let x = bnd.minX + 3; x < bnd.maxX - 2.8; x += 5.6)
        if (fits(x, y, width, depth)) {
          const centre = y + (unitDepth - depth) / 2

          const outlet =
            facility === 'burger-counter' &&
            !foodCounter &&
            fits(x, centre, width, unitDepth, 0.8)

          if (outlet) {
            add(room(facility, width, unitDepth), x, centre)
            foodCounter = {
              level: 1,
              corners: cornersOf(x, centre, width, unitDepth),
            }
            reserved.push({ x, y: centre, w: width, d: unitDepth })
          } else add(counter, x, y)

          counters.push([
            ...toWorld(x, outlet ? centre - 1.03 : y - depth / 2 + 0.68),
            h + Math.PI / 2,
            0,
          ])
          serviceY = y
        }
  }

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

  function furnishRows(rooms, w, d, dx, dy) {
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
        if (!fits(x, y, w, d)) continue

        let layout = rooms[taken.length % rooms.length]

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

        const start = seats.length

        add(layout, x, y)
        if (kind === 'class')
          classrooms.push({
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

        taken.push({ x, y, w, d })
      }
  }

  if (sports) furnishSportsHall(kind, bnd, fits, add)
  else if (kind !== 'shop') {
    const templates = (sizes ?? [4]).map((size) =>
      room(kind, w, d, size, dormLayout),
    )

    if (balcony) {
      placeBalconyRooms(
        place.rings.map((r) => r.map(toLocal)),
        w,
        d,
        fits,
        (x, y, sign) => add(templates[0], x, y, sign),
      )
    } else {
      furnishRows(templates, w, d, w + 0.38, d + 1.6)
      // End walls and entrance facilities can offset a whole row on a narrow wing.
      if (dormLayout) furnishRows(templates, w, d, 0.8, 0.8)
    }
  }
  if (kind === 'class')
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
    seats,
    beds,
    performers: hall ? [...players, ...hall.participants] : players,
    counters,
    services: placed,
    kioskBay,
    foodCounter,
    shopCorners,
    teachingRoom,
    meetingRooms,
    computerLabs,
    classrooms,
  }
}
