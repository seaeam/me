import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { bench } from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import { openBook } from '../../models/book'
import { pairedDesks, teamSeminar } from '../interiors/academic-furnishings'
import { drawingStudio, studioPitch } from '../interiors/drawing-studio'
import { lectureSupport } from '../interiors/lecture-hall'
import { furnishLibrary } from '../interiors/library-bays'
import { mediaLab } from '../interiors/media-lab'
import { conferenceRoom } from '../interiors/meeting-room'
import {
  exhibitionBay,
  exhibitWorkshop,
  serviceWindow,
  tutorialBay,
} from '../interiors/public-interior'
import { officeBayKinds, publicOfficeBay } from '../interiors/public-offices'
import {
  furnishDorm,
  furnishLoftDorm,
  furnishSharedTableDorm,
} from '../interiors/residence-room'
import { furnishGuestRoom } from '../interiors/residential-furnishings'
import {
  canteenCounter,
  clinicalEquipment,
  foyerNotices,
  mealSettings,
  trayReturn,
  warmupBay,
  workroom,
} from '../interiors/room-equipment'
import { discussionRoom } from '../interiors/smart-classroom'
import { desk } from '../interiors/study-desk'
import { tieredClassroom } from '../interiors/tiered-classroom'
import type { RoomLayout } from './interior-layout-types'
import type {
  Berth,
  DiningSpots,
  PlanPoint,
  RoomSeat,
  RoomStation,
} from './room-types'
import { diningChairOffset } from './visit-room'

export function roomTemplate(
  kind: string,
  w: number,
  d: number,
  capacity = 4,
  dormLayout?: string,
): RoomLayout {
  const guest = kind.startsWith('home') || kind.startsWith('hotel')
  const balcony = dormLayout === 'balcony'

  const parts = new Map<string, Part>(),
    seats: RoomSeat[] = [],
    tasks: RoomStation[] = [],
    berths: Berth[] = []

  const exits = ['group-classroom', 'team-seminar'].includes(kind)
    ? new Map<RoomSeat, PlanPoint[]>()
    : undefined

  let tableLight, treadHeight

  function piece(name: string) {
    const existing = parts.get(name)

    if (existing) return existing

    const next = new Part()

    parts.set(name, next)

    return next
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
    guest ||
    [
      'dorm',
      'records',
      'modelling',
      'it-service',
      'faculty-office',
      'project-office',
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

    for (const [index, [sx, sy, h]] of dorm.seats.entries()) {
      const dx = Math.cos(h)

      const z = dormLayout === 'shared-table' ? 0.81 : 0.8

      if (index === 0 || index === 3 || index === 5) {
        const laptop = piece('student-laptops')
        const x = sx + dx * (dormLayout === 'shared-table' ? 0.72 : 0.77)

        laptop.box(x - 0.14, sy - 0.18, z, 0.28, 0.36, 0.017, 'k')
        laptop.box(
          x + dx * 0.13 - 0.01,
          sy - 0.18,
          z + 0.017,
          0.02,
          0.36,
          0.23,
          'g',
        )
        tasks.push({ deskTask: 'typingNotes' })
        continue
      }

      materials.box(sx + dx * 0.77 - 0.095, sy - 0.14, z, 0.19, 0.28, 0.024)
      tasks.push({ deskTask: 'takingNotes' })
    }

    seats.push(...dorm.seats)
    berths.push(...dorm.berths)
  } else if (guest) {
    furnishGuestRoom(piece, w, d, kind, seats, tasks, berths)
  } else if (kind === 'team-seminar') {
    teamSeminar(piece, w, d, seats, tasks, exits!)
  } else if (kind === 'paired-class') {
    pairedDesks(piece, w, d, seats, tasks)
  } else if (kind === 'media-lab') {
    seats.push(...mediaLab(piece, w, d))
    tasks.push(...seats.map(() => ({ deskTask: 'typingNotes' })))
  } else if (kind === 'drawing-studio') {
    seats.push(...drawingStudio(piece, w, d))
    tasks.push(...seats.map(() => ({ deskTask: 'sketching' })))
  } else if (kind === 'group-classroom') {
    seats.push(...discussionRoom(piece, w, d, exits!))
  } else if (classroom) {
    treadHeight = tieredClassroom(
      piece,
      w,
      d,
      kind === 'smart-classroom',
      seats,
      tasks,
    )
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
    const spots: DiningSpots = { dine: [] }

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

    mealSettings(piece, seats)
    trayReturn(piece, w, seats, tasks)
  } else if (
    ['lunch', 'two-top', 'sharing-table', 'meeting-room'].includes(kind)
  ) {
    const meeting = kind === 'meeting-room'
    const patrons: DiningSpots = { dine: [] }

    const tableSizes: Partial<Record<string, [number, number]>> = {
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
    const spots: DiningSpots = { dine: [] }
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
