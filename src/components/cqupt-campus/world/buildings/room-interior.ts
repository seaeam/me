import { Group } from 'three'
import { floorProgramme } from '../../data/floor-programmes'
import { bounds, contains } from '../../kernel/footprint'
import {
  classroomWalk,
  instructorWalk,
  rowExit,
} from '../../sim/activities/classroom-walk'
import { washroomBay } from '../../sim/activities/classroom-washroom'
import { deskVisit, standingVisit } from '../../sim/activities/indoor-task'
import {
  academicCommons,
  academicFloor,
  academicVisitor,
} from '../interiors/academic-floor'
import { placeAdministrationFloor } from '../interiors/administration-floor'
import { binhuAisle, furnishBinhuFloor } from '../interiors/binhu-floor'
import {
  academicAuditorium,
  yilunFloor,
  yuhonglianFloor,
} from '../interiors/cultural-floors'
import { digitalLibraryFloor } from '../interiors/digital-library-floor'
import { diningRoomRows, placeDiningZones } from '../interiors/dining-zones'
import { placeFoodStreet } from '../interiors/food-court'
import { placeLectureHall } from '../interiors/lecture-hall'
import { libraryFloor } from '../interiors/library-bays'
import { publicFloorZones } from '../interiors/public-floor-zones'
import { arrangePublicHall } from '../interiors/public-interior'
import {
  balconyHalls,
  hallRoomSizes,
  mingliRoomSizes,
  placeBalconyRooms,
  zhixingRooms,
} from '../interiors/residence-room'
import { roomMix } from '../interiors/room-mix'
import { placeSupermarket } from '../interiors/supermarket-floor'
import { addTableLights } from '../interiors/table-lighting'
import {
  placeTeachingWings,
  workshopClass,
} from '../interiors/teaching-workshops'
import { furnishSportsHall } from '../sports/sports-hall'
import { placeFloorServices } from './floor-services'
import { furniturePlacement } from './furniture-placement'
import type {
  BedroomLayout,
  CeilingCircuit,
  CounterPlacement,
  IndoorActor,
  RoomBuilding,
  RoomLayout,
} from './interior-layout-types'
import { roomClearance, roomFrame } from './room-frame'
import { roomSeats } from './room-seats'
import { roomTemplate as room } from './room-template'
import type { PlanPoint, RoomRectangle } from './room-types'
import type { ClassroomGroup } from './section-occupant'
import { besideStair } from './stairs'
import { byDoor } from './visit-room'

// A room module is rotated to the building's longest facade. Its perimeter,
// doorway and furniture must all fit inside the shell and avoid the stair bay.
export function roomInterior(
  b: RoomBuilding,
  kind: string,
  stairs: Parameters<typeof besideStair>[0] | null | undefined,
  facility: string | undefined,
  services: string[] = [],
  opening?: PlanPoint[],
  level = 1,
) {
  const { place, base, visit } = b

  const frame = roomFrame(place.rings, (x, y) =>
    Boolean(stairs && besideStair(stairs, x, y)),
  )

  const { outer, origin, h, toWorld, toLocal, cornersOf, walkable, bnd } = frame

  const programs: Partial<Record<string, typeof academicAuditorium>> = {
    重庆邮电大学雨红莲: yuhonglianFloor,
    宜伦楼: yilunFloor,
    学术报告厅: academicAuditorium,
    数字图书馆: digitalLibraryFloor,
  }

  const publicProgram = programs[place.name ?? '']

  // The smaller room fixtures use their compact bays. On the mapped wings
  // there is room for suites, their equipment and circulation all on one floor.
  const largePublic = publicProgram && bnd.maxX - bnd.minX >= 35
  const academic = academicFloor(place.name ?? '', level)

  const supermarket =
    place.name === '莘莘美食城' && kind === 'shop' && level === 1

  // Only the entrance storey has a lobby. Even buildings with no
  // simulated visitor need space on the inside of the exterior doors.
  const doorway = level === 1 ? (visit ?? b.entrance) : null

  const compact =
    !visit && (bnd.maxX - bnd.minX < 16 || (kind === 'reading' && !largePublic))

  const good = (p: PlanPoint) =>
    walkable(p) &&
    !(
      doorway &&
      byDoor(doorway, ...p) &&
      (!compact ||
        Math.hypot(p[0] - doorway.door[0], p[1] - doorway.door[1]) < 2.4)
    )

  const circuits = new Map<string, CeilingCircuit>()
  const bedrooms: BedroomLayout[] = []

  const { addParts, assemble } = furniturePlacement(toWorld, h, base)

  const { seats, beds, stations, install } = roomSeats()
  const players: IndoorActor[] = []
  let practiceIndex = 0

  function add(template: RoomLayout, x: number, y: number, sign = 1) {
    const angle = sign === 1 ? h : h + Math.PI

    const point = (dx: number, dy: number) =>
      toWorld(x + sign * dx, y + sign * dy)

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

    if (template.practice)
      players.push(...template.practice(point, place, angle, practiceIndex++))

    if (template.tableLight) {
      const { kind, length, y: offset } = template.tableLight

      const key = kind + '/' + length

      let circuit = circuits.get(key)

      if (!circuit) {
        circuit = { kind, length, positions: [] }
        circuits.set(key, circuit)
      }

      circuit.positions.push([
        ...point(0, offset),
        Math.cos(angle),
        Math.sin(angle),
      ])
    }

    addParts(template.parts, x, y, angle)

    install(template, point, angle)
  }

  const sizes = kind === 'dorm' ? hallRoomSizes[place.name ?? ''] : undefined

  const dormLayout =
    sizes &&
    (zhixingRooms[place.name ?? '']?.layout ??
      (balconyHalls[place.name ?? '']
        ? 'balcony'
        : mingliRoomSizes[place.name ?? '']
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

  const diningPlan = kind === 'lunch' && diningRoomRows(place.name ?? '', level)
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

  const fits = roomClearance(reserved, toWorld, good, sports ? 1.5 : 0)

  const communal =
    kind === 'dorm' &&
    b.entrance &&
    !loftDesks &&
    !services.includes('shared-washroom')

  const { placed, serviceUsers, kioskBay, shopCorners } = placeFloorServices({
    kind,
    facility,
    services: communal ? [...services, 'shared-washroom'] : services,
    supermarket,
    doorway,
    visit,
    frame,
    reserved,
    players,
    fits,
    addParts,
  })

  const grouping4301 = place.name === '第四教学楼' && level === 3
  const computerLabs: Record<string, PlanPoint[]> = {}
  const labNumbers = facility === 'media-lab' ? place.computerLabs : null
  const taken: RoomRectangle[] = []
  const classrooms: ClassroomGroup[] = []
  let washroomPlaced = false
  const counters: CounterPlacement[] = []

  const forum = facility === 'yifu-forum'
  // Put the illustrated forum in the rounded west wing of the mapped outline.
  const west = forum && outer.reduce((a, b) => (a[0] < b[0] ? a : b))
  const arc = west && bounds(outer.filter(([x]) => x < west[0] + 8))

  const wing: PlanPoint | null =
    arc && west ? [west[0] + 12, (arc.minY + arc.maxY) / 2] : null

  const hallDoor: PlanPoint = wing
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
  const workshops: ReturnType<typeof workshopClass>[] = []
  let teachingRoom = hall?.corners
  let foodCounter
  let serviceY: number | undefined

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

          const point = (u: number, v: number) =>
            toWorld(x + sign * u, y + sign * v)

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

  const meetingRooms: Record<number, PlanPoint[]> = {}

  if (facility === 'yifu-meetings') {
    for (const [number, type, width, depth] of [
      [205, 'conference-room', 12, 8.5],
      [211, 'meeting-room', 7.6, 5.8],
    ] as const) {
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

  function furnishRows(
    rooms: RoomLayout[],
    w: number,
    d: number,
    dx: number,
    dy: number,
    limit = Infinity,
  ) {
    for (
      let row =
        (serviceY ?? bnd.minY) + (serviceY === undefined ? 0.45 : 2.9) + d / 2;
      row < bnd.maxY - d / 2 - 0.29;
      row += dy
    )
      for (
        let x = bnd.minX + 0.45 + w / 2;
        x < bnd.maxX - w / 2 - 0.29;
        x += dx
      ) {
        // Put the far row against its own facade. A regular grid leaves
        // the extra depth behind the beds, beyond the reach of the windows.
        const far = bnd.maxY - d / 2 - 0.45

        const residential =
          kind === 'dorm' || kind === 'hotel' || kind === 'home'

        const align =
          residential &&
          row > (bnd.minY + bnd.maxY) / 2 &&
          row + dy > far &&
          far > row

        const y = align && fits(x, far, w, d) ? far : row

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

        const faceAisle =
          ['lab', 'home', 'hotel', 'clinic', 'dorm'].includes(kind) &&
          y > (bnd.minY + bnd.maxY) / 2

        add(layout, x, y, faceAisle ? -1 : 1)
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
            play(time: number) {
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

        const instructor = layout.instructor

        if (kind === 'class' && instructor) {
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
                instructor,
                d,
                (u, v) => toWorld(x + u, y + v),
                h,
                layout.treadHeight,
              )
            },
            walk(
              index: number,
              schedule: ReturnType<
                typeof import('../../sim/activities/classroom-walk').classroomSchedule
              >,
              earliest: number,
              studySeat: boolean,
            ) {
              const seat = layout.seats[index]

              const turns =
                layout.exits?.get(seat) ??
                rowExit(seat, layout.chairSpacing ?? 0.86)

              return classroomWalk(
                seat,
                turns,
                {
                  depth: d,
                  washroom,
                  world: (u: number, v: number) => toWorld(x + u, y + v),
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
      programmeBay = placeTeachingWings(programme[0], level, place.name ?? '', {
        bounds: bnd,
        fits,
        add(layout: RoomLayout, x: number, y: number, depth: number) {
          const start = seats.length

          add(layout, x, y)
          if (kind === 'class' && layout.seats.length) {
            const world = (dx: number, dy: number) => toWorld(x + dx, y + dy)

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
        ? level === 1
          ? ['forms', 'notice-foyer', 'forms', 'foyer']
          : level === 2
            ? ['device-intake', 'it-service', 'forms', 'notice-foyer']
            : ['records', 'office', 'project-office', 'case-office']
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
    const entrance: PlanPoint = visit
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
    const mix = roomMix(place, kind, level)

    const templates = mix
      ? mix.map((use) => room(use, w, d))
      : kind === 'lunch'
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

  let furniture: Group | undefined

  function buildFurniture() {
    const combined = assemble()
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
