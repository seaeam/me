import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import type { CampusBuilding } from '../../kernel/model-types'
import { standingVisit } from '../../sim/activities/indoor-task'
import type { Fits } from './interior-layout-types'
import type { PlanPoint, RoomRectangle } from './room-types'

function clearAisle(
  start: PlanPoint,
  end: PlanPoint,
  clear: (x: number, y: number) => boolean,
) {
  const dx = end[0] - start[0],
    dy = end[1] - start[1]

  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.45))
  const aisle = []

  for (let i = 0; i <= steps; i++) {
    const x = start[0] + (dx * i) / steps,
      y = start[1] + (dy * i) / steps

    for (const u of [-0.55, 0, 0.55])
      for (const v of [-0.55, 0, 0.55]) if (!clear(x + u, y + v)) return

    aisle.push({ x, y, w: 1.1, d: 1.1 })
  }

  return aisle
}

// Face the facility toward the entrance and reserve its approach around reception.
export function bayByLobby(
  entry: PlanPoint,
  width: number,
  fits: Fits,
  clear: (x: number, y: number) => boolean,
  turns: PlanPoint[],
  approachDistance: number,
) {
  const [cx, cy] = entry

  const approaches: { start: PlanPoint; aisle: RoomRectangle[] }[] = [
    { start: entry, aisle: [] },
  ]

  for (const start of turns) {
    const aisle = clearAisle(entry, start, clear)

    if (aisle) approaches.push({ start, aisle })
  }

  const quarter = Math.PI / 2
  let best
  let nearest = Infinity

  for (let dx = -12; dx <= 12; dx++)
    for (let dy = -12; dy <= 12; dy++) {
      const x = cx + dx,
        y = cy + dy

      const distance = Math.hypot(dx, dy)

      if (distance >= nearest || !fits(x, y, width, width)) continue

      const angle =
        Math.round((Math.atan2(-dy, -dx) - quarter) / quarter) * quarter

      const standing: PlanPoint = [
        x - Math.sin(angle) * approachDistance,
        y + Math.cos(angle) * approachDistance,
      ]

      for (const approach of approaches) {
        const aisle = clearAisle(approach.start, standing, clear)

        if (!aisle) continue

        best = {
          x,
          y,
          w: width,
          d: width,
          angle,
          aisle: [...approach.aisle, ...aisle],
        }
        nearest = distance
        break
      }
    }

  return best
}

export function commonFacilities(kind: string, place: CampusBuilding) {
  if (kind === 'dorm') return ['water', 'laundry']
  if (place?.studentKiosk) return ['water', 'student-kiosk']

  return ['class', 'lab', 'reading', 'office', 'auditorium'].includes(kind)
    ? ['water']
    : []
}

// The free space in front is part of the bay, for filling a bottle or
// opening a drum door. Each machine faces the same public aisle.
export function serviceBay(type: string) {
  const parts = new Map<string, Part>()

  if (type === 'shared-washroom') {
    const p = new Part()

    const width = 4.2,
      depth = 3.4

    const x = -width / 2,
      y = -depth / 2

    // A cross aisle connects the basin, WC and screened shower to the door.
    p.box(x, y, 0, width, 0.12, 1.28)
    for (const wall of [x, -x - 0.12]) p.box(wall, y, 0, 0.12, depth, 1.28)

    for (const wall of [x, 0.55])
      p.box(wall, -y - 0.12, 0, -x - 0.55, 0.12, 1.28)

    for (const divider of [-0.65, 0.65]) p.box(divider, y, 0, 0.1, 1.55, 1.4)

    p.box(-1.7, y + 0.3, 0, 0.55, 0.72, 0.4)
    p.box(-1.78, y + 0.13, 0.77, 0.72, 0.13, 0.29)
    p.box(-0.44, y + 0.15, 0.76, 0.88, 0.54, 0.12)
    p.box(-0.04, y + 0.21, 0.88, 0.08, 0.16, 0.12)
    p.box(1.32, y + 0.14, 0.82, 0.06, 0.06, 1.06)
    p.box(1.28, y + 0.15, 1.82, 0.16, 0.28, 0.06)
    p.box(1.52, y + 1.42, 0, 0.46, 0.09, 1.4)
    parts.set('shared-washroom', p)

    return { parts, seats: [], w: width, d: depth }
  }
  if (type === 'student-kiosk') {
    const cabinet = new Part(),
      screen = new Part(),
      tray = new Part()

    cabinet.box(-0.39, -1.01, 0, 0.78, 0.61, 0.77)
    cabinet.box(-0.39, -1.01, 0.77, 0.78, 0.43, 0.3)
    cabinet.box(-0.39, -1.01, 1.07, 0.78, 0.19, 0.69)
    screen.box(-0.32, -0.82, 1.24, 0.64, 0.035, 0.42, 'g')
    cabinet.box(0.16, -0.73, 1.07, 0.15, 0.12, 0.025, 'k')
    tray.box(-0.26, -0.579, 0.8, 0.52, 0.02, 0.07, 'k')
    tray.box(-0.29, -0.58, 0.77, 0.58, 0.22, 0.035)
    parts.set('student-kiosk', cabinet)
    parts.set('kiosk-screen', screen)
    parts.set('kiosk-paper-tray', tray)

    return { parts, seats: [], w: 2.2, d: 2.2 }
  }
  if (type === 'water') {
    const p = new Part()

    p.box(-0.36, -0.84, 0, 0.72, 0.46, 0.75)
    p.box(-0.36, -0.84, 0.75, 0.72, 0.16, 0.49)
    p.box(-0.36, -0.84, 1.24, 0.72, 0.42, 0.13)
    p.box(-0.32, -0.65, 0.75, 0.64, 0.24, 0.035, 'g')
    for (const x of [-0.16, 0.16]) p.cylZ(x, -0.53, 1.16, 0.024, 0.08, 8, 'k')

    parts.set('drinking-water', p)

    return { parts, seats: [], w: 1.16, d: 1.92 }
  }

  for (const [index, name] of ['washer', 'dryer'].entries()) {
    const p = new Part()
    const x = index ? 0.44 : -0.44

    p.box(x - 0.34, -1.01, 0, 0.68, 0.72, 0.94)
    p.cylY(x, -0.29, 0.47, 0.235, 0.035, 20)
    p.cylY(x, -0.253, 0.47, 0.186, 0.015, 20, 'g')
    p.cylY(x + 0.22, -0.29, 0.82, 0.047, 0.024, 10, 'k')
    if (name === 'washer') p.box(x - 0.25, -0.29, 0.79, 0.17, 0.022, 0.07, 'g')
    else
      for (const z of [0.12, 0.16, 0.2])
        p.box(x - 0.23, -0.29, z, 0.19, 0.015, 0.009, 'k')

    parts.set(name, p)
  }

  return { parts, seats: [], w: 1.92, d: 2.12 }
}

// Paths stay inside the equipment bay already reserved when the floor was laid out.
export function serviceUser(type: string, centre: PlanPoint, angle: number) {
  const face = angle - Math.PI / 2

  const point = (u: number, v: number): PlanPoint => [
    centre[0] + u * Math.cos(angle) - v * Math.sin(angle),
    centre[1] + u * Math.sin(angle) + v * Math.cos(angle),
  ]

  if (type === 'laundry')
    return {
      ...standingVisit(
        [point(-0.44, 0.31), point(0.44, 0.31)],
        [face, face],
        ['unloadingWasher', 'loadingDryer'],
      ),
      roomKind: 'dorm',
      seatRank: 0.24,
    }

  if (type === 'student-kiosk')
    return standingVisit(
      [point(0, 0.03), point(0.17, 0.82)],
      [face, face],
      ['usingStudentKiosk', 'checkingPrintout'],
    )
}
