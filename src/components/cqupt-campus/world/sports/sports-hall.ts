import type { Coordinate } from '../../kernel/geo-types'
import type { RoomSeat } from '../buildings/room-types'
import type {
  Fits,
  AddRoom,
  RoomLayout,
} from '../buildings/interior-layout-types'
import type { CampusField, Elevation } from '../../kernel/model-types'
import type { Bounds } from '../../kernel/footprint'
import { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import {
  bench,
  ring,
} from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { courtAxes } from './court'
import {
  floodlitSidelines,
  guihuaSupply,
  scorerTable,
} from './basketball-amenities'
import {
  basketballPractice,
  tablePractice,
  tableCentres,
  exercises,
} from './sports-practice'

function seating(
  part: Part,
  seats: RoomSeat[],
  x: number,
  y: number,
  face: string,
) {
  bench(part, x, y, face, 0)
  seats.push([x, y, face === 'w' ? Math.PI : Math.PI / 2, 0, 0.48, 1.2])
}

function circle(
  part: Part,
  ink: string,
  x: number,
  y: number,
  radius: number,
  height: number,
  count: number,
) {
  const segments = ring(x, y, radius, height, count)

  for (let i = 0; i < segments.length; i += 2)
    part.seg(ink, segments[i], segments[i + 1])
}

function basketballCourt() {
  const boundary = new Part(),
    paint = new Part(),
    stands = new Part(),
    rims = new Part(),
    nets = new Part(),
    benches = new Part(),
    seats: RoomSeat[] = []

  const z = 0.035

  const line = (p: Part, x: number, y: number, xx: number, yy: number) =>
    p.seg('line', W(x, y, z), W(xx, yy, z))

  for (const x of [-7.5, 7.5]) line(boundary, x, -14, x, 14)

  for (const y of [-14, 14]) line(boundary, -7.5, y, 7.5, y)

  line(paint, -7.5, 0, 7.5, 0)
  circle(paint, 'line', 0, 0, 1.8, z, 40)

  for (const side of [-1, 1]) {
    const rim = side * 12.425,
      board = side * 12.8

    for (const x of [-2.45, 2.45]) line(paint, x, side * 14, x, side * 8.2)

    line(paint, -2.45, side * 8.2, 2.45, side * 8.2)
    circle(paint, 'detail', 0, side * 8.2, 1.8, z, 32)

    // The three-point arc meets the two short, straight corner lines.
    const corner = Math.acos(6.6 / 6.75)
    let last: Coordinate = [-6.6, side * 14]

    for (let i = 0; i <= 40; i++) {
      const a = Math.PI - corner - ((Math.PI - 2 * corner) * i) / 40

      const xy: Coordinate = [
        6.75 * Math.cos(a),
        rim - side * 6.75 * Math.sin(a),
      ]

      line(paint, ...last, ...xy)
      last = xy
    }

    line(paint, ...last, 6.6, side * 14)

    stands.box(-0.49, side * 15.75 - 0.56, 0, 0.98, 1.12, 0.42)
    stands.box(-0.12, side * 15.75 - 0.12, 0.42, 0.24, 0.24, 3.05)
    stands.box(-0.1, Math.min(board, side * 15.75), 3.34, 0.2, 2.95, 0.13)
    stands.box(-0.9, board - 0.03, 2.9, 1.8, 0.06, 1.05, 'g')
    stands.box(
      -0.08,
      Math.min(rim, board),
      3.015,
      0.16,
      Math.abs(board - rim),
      0.035,
    )
    circle(rims, 'line', 0, rim, 0.225, 3.05, 32)
    circle(nets, 'detail', 0, rim, 0.135, 2.66, 16)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4

      nets.seg(
        'detail',
        W(0.225 * Math.cos(a), rim + 0.225 * Math.sin(a), 3.05),
        W(0.135 * Math.cos(a + 0.3), rim + 0.135 * Math.sin(a + 0.3), 2.66),
      )
    }

    for (const y of [3.3, 5.6]) seating(benches, seats, 10, side * y, 'w')
  }

  return {
    practice: basketballPractice,
    parts: new Map([
      ['court-boundaries', boundary],
      ['court-markings', paint],
      ['backstops', stands],
      ['basket-rims', rims],
      ['basket-nets', nets],
      ['team-benches', benches],
    ]),
    seats,
    berths: [],
  }
}

export function outdoorBasketball(field: CampusField, elevation: Elevation) {
  const group = new Group()
  const court = basketballCourt()

  for (const [name, template] of court.parts) {
    if (name === 'team-benches') continue

    const batch = new Part()

    for (const { center, angle } of field.courts ?? [])
      batch.put(template, ...center, angle, elevation(...center))

    group.add(batch.build(name))
  }

  if (field.courtsIllustrated) {
    const { point } = courtAxes(field.frame)
    const seats = new Part()
    const cabinet = new Part()

    for (const offset of [-4.6, -2.2, 2.2, 4.6]) bench(seats, offset, 0, 's', 0)

    // Glass front, drink shelves, payment panel and delivery slot.
    cabinet.box(-0.63, -0.42, 0, 1.26, 0.84, 1.96)
    cabinet.box(-0.54, 0.419, 0.52, 0.76, 0.02, 1.27, 'g')
    for (let row = 0; row < 3; row++) {
      const z = 0.59 + row * 0.39

      cabinet.box(-0.5, 0.44, z, 0.69, 0.02, 0.024, 'k')
      for (let i = 0; i < 4; i++)
        cabinet.cylZ(-0.42 + i * 0.15, 0.46, z + 0.02, 0.042, 0.19, 8)
    }

    cabinet.box(0.31, 0.42, 1.09, 0.21, 0.034, 0.36, 'k')
    cabinet.box(-0.42, 0.42, 0.2, 0.62, 0.025, 0.19, 'k')

    const center = point(0.5, 0.15)
    const target = point(0.5, 0.5)

    const angle =
      Math.atan2(target[1] - center[1], target[0] - center[0]) - Math.PI / 2

    guihuaSupply(group, center, angle, elevation)

    for (const [part, name] of [
      [seats, 'court-rest-benches'],
      [cabinet, 'court-vending'],
    ]) {
      const batch = new Part()

      batch.put(part, ...center, angle, elevation(...center))
      group.add(batch.build(name))
    }
  }

  if (field.floodlit) floodlitSidelines(group, field, elevation)

  return group
}

function tableTennisRoom() {
  const tops = new Part(),
    nets = new Part(),
    frames = new Part(),
    partitions = new Part(),
    benches = new Part(),
    seats: RoomSeat[] = []

  for (const [x, y] of tableCentres) {
    tops.box(x - 1.37, y - 0.7625, 0.71, 2.74, 1.525, 0.05, 'g')
    tops.seg('line', W(x - 1.37, y, 0.761), W(x + 1.37, y, 0.761))
    for (const dx of [-0.95, 0.95])
      for (const dy of [-0.52, 0.52])
        frames.box(x + dx - 0.04, y + dy - 0.04, 0, 0.08, 0.08, 0.71)

    for (const end of [-0.915, 0.915])
      nets.box(x - 0.018, y + end - 0.018, 0.71, 0.036, 0.036, 0.2025)

    nets.box(x - 0.01, y - 0.915, 0.76, 0.02, 1.83, 0.1525, 'g')
  }

  // Keep the waiting area outside the playing bays with an open side for access.
  partitions.box(-21, -11.7, 0, 42, 0.15, 1.25)
  partitions.box(-21, -11.7, 0, 0.15, 23.4, 1.25)
  partitions.box(20.85, -11.7, 0, 0.15, 23.4, 1.25)
  for (const x of [-12, 0, 12]) seating(benches, seats, x, -10.6, 's')

  const dividers = new Part(),
    cart = new Part()

  for (const y of [-3.5, 3.5]) {
    for (const x of [-15, -5, 5, 15]) {
      dividers.box(x - 3.5, y - 0.035, 0.13, 7, 0.07, 0.72, 'g')
      for (const end of [-3.4, 3.4])
        dividers.box(x + end - 0.08, y - 0.21, 0, 0.16, 0.42, 0.13)
    }
  }

  // Park the folding ball cart in the waiting bay, beyond all table ends.
  cart.box(17.92, -10.72, 0.62, 1.26, 0.7, 0.08)
  for (const x of [17.95, 19.1])
    for (const y of [-10.68, -10.09]) {
      cart.cylZ(x, y, 0.08, 0.035, 0.99, 8)
      cart.cylY(x, y - 0.035, 0.09, 0.08, 0.07, 8, 'k')
    }

  for (const y of [-10.69, -10.07])
    cart.box(17.94, y, 0.7, 1.2, 0.035, 0.33, 'g')

  cart.box(17.94, -10.69, 1.06, 1.2, 0.035, 0.045)
  cart.box(17.94, -10.07, 1.06, 1.2, 0.035, 0.045)

  return {
    practice: tablePractice,
    parts: new Map([
      ['table-tops', tops],
      ['table-court-dividers', dividers],
      ['table-kit-cart', cart],
      ['table-nets', nets],
      ['table-frames', frames],
      ['sports-room-walls', partitions],
      ['sports-benches', benches],
    ]),
    seats,
    berths: [],
  }
}

function trainingRoom(weights: boolean): RoomLayout {
  const bar = new Part()

  const walls = new Part(),
    kit = new Part(),
    benches = new Part(),
    seats: RoomSeat[] = []

  walls.box(-10, -8, 0, 20, 0.15, 1.25)
  walls.box(-10, -8, 0, 0.15, 16, 1.25)
  walls.box(9.85, -8, 0, 0.15, 16, 1.25)
  if (weights) {
    for (const x of [-5, 0, 5]) {
      // Flat bench, uprights, bar and plates.
      kit.box(x - 0.27, -0.8, 0.43, 0.54, 1.6, 0.09, 'g')
      for (const y of [-0.68, 0.68])
        kit.box(x - 0.18, y - 0.08, 0, 0.36, 0.16, 0.43)

      for (const side of [-1, 1]) {
        kit.box(x + side * 0.61 - 0.04, -0.67, 0, 0.08, 0.08, 1.15)

        if (x !== 0) continue

        const plate = Array.from({ length: 16 }, (_, i) => {
          const angle = (i * Math.PI) / 8

          return [
            x + side * 0.84 - 0.035,
            0.2 * Math.cos(angle),
            0.2 * Math.sin(angle),
          ]
        })

        bar.extrude(plate, [0.07, 0, 0], 'k', { seams: false })
      }

      if (x === 0) bar.box(-1.04, -0.0225, -0.0225, 2.08, 0.045, 0.045)
    }
  } else {
    for (let x = -7; x < 7; x += 2)
      for (let y = -5; y < 5; y += 2) kit.box(x, y, 0, 1.99, 1.99, 0.035, 'g')
  }

  for (const x of [-4, 4]) seating(benches, seats, x, -6.6, 's')

  return {
    practice: (point, place, angle) =>
      exercises(point, place, angle, weights, () => bar.build('barbell')),
    parts: new Map([
      ['sports-room-walls', walls],
      [weights ? 'weight-training' : 'training-mats', kit],
      ['sports-benches', benches],
    ]),
    seats,
    berths: [],
  }
}

export function furnishSportsHall(
  sport: string,
  bounds: Bounds,
  fits: Fits,
  add: AddRoom,
) {
  const x = (bounds.minX + bounds.maxX) / 2,
    y = (bounds.minY + bounds.maxY) / 2

  // Each bay includes run-off space. Never shorten a court to squeeze it in.
  function place(
    template: RoomLayout,
    dx: number,
    dy: number,
    width: number,
    depth: number,
  ) {
    for (const shift of [0, -1.5, 1.5, -3, 3, -4.5, 4.5])
      if (fits(x + dx, y + dy + shift, width, depth)) {
        add(template, x + dx, y + dy + shift)

        return
      }
  }

  if (sport === 'basketball') {
    const court = basketballCourt()

    // This table fits between the two existing team benches, looking across
    // the touchline. Keep it out of the outdoor court template.
    const officials = new Part()

    officials.put(scorerTable(), 9.5, 0, Math.PI / 2)
    court.parts.set('indoor-scorers', officials)
    for (const dx of [-29, 0, 29]) place(court, dx, 0, 21.8, 33.6)
  } else {
    place(tableTennisRoom(), -20, 0, 43, 24.5)
    place(trainingRoom(true), 17, 0, 20.8, 16.8)
    place(trainingRoom(false), 40, 0, 20.8, 16.8)
  }
}
