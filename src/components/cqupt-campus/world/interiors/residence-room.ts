import type { Fits } from '../buildings/interior-layout-types'
import type {
  Berth,
  FurniturePart,
  PlanPoint,
  RoomPiece,
  RoomSeat,
} from '../buildings/room-types'

// Source for the room capacities is linked in the map credits. The furniture
// arrangements and the mix of room types within a storey are illustrative.
export const mingliRoomSizes: Partial<Record<string, number[]>> =
  Object.fromEntries(
    Array.from({ length: 9 }, (_, i) => ['明理苑' + (i + 1) + '舍', [6]]),
  )

// Municipal residence approvals identify these specific halls by name or by
// their former building number. The welcome guides illustrate their furniture.
export const balconyHalls: Record<
  string,
  { size: number; guide: string; photo: string; approval: string }
> = {
  兴业苑2舍: {
    size: 6,
    guide: 'xingyeyuan',
    photo: 'xy4.jpg',
    approval: '202109/t20210901_9645929',
  },
  兴业苑3舍: {
    size: 6,
    guide: 'xingyeyuan',
    photo: 'xy4.jpg',
    approval: '202003/t20200304_5585015',
  },
  宁静苑9舍: {
    size: 4,
    guide: 'ningjingyuan',
    photo: 'nj5.jpg',
    approval: '202003/t20200304_5579664',
  },
}

// Photographs zx2 and zx4 are captioned with the former dormitory numbers.
export const zhixingRooms: Record<
  string,
  { size: number; layout: string; photo: string }
> = {
  知行苑5舍: { size: 4, layout: 'shared-table', photo: 'zx2.jpg' },
  知行苑7舍: { size: 6, layout: 'balcony', photo: 'zx4.jpg' },
  知行苑8舍: { size: 6, layout: 'balcony', photo: 'zx4.jpg' },
}

export const hallRoomSizes: Partial<Record<string, number[]>> = {
  ...Object.fromEntries(
    Object.entries({ ...balconyHalls, ...zhixingRooms }).map(([name, hall]) => [
      name,
      [hall.size],
    ]),
  ),
  ...mingliRoomSizes,
  明志苑1舍: [3, 4, 6],
  明志苑2舍: [6],
  明志苑3舍: [6],
}

function bedFrame(
  p: FurniturePart,
  x: number,
  y: number,
  left: boolean,
  tiers: number[],
) {
  const upper = tiers.includes(1.47)
  const ladderStart = upper && tiers.length === 1 ? 1.84 : 1.44
  const berths: Berth[] = []

  for (const dx of [0, 0.88])
    for (const dy of [0, 1.96])
      p.box(x + dx, y + dy, 0, 0.07, 0.07, upper ? 1.98 : 0.68)

  for (const z of tiers) {
    p.box(x, y, z, 0.95, 2.03, 0.11)
    p.box(x + 0.035, y + 0.035, z + 0.11, 0.88, 1.96, 0.09, 'g')
    p.box(x + 0.12, y + 0.13, z + 0.2, 0.67, 0.38, 0.08)
    berths.push({
      foot: [x + 0.475, y + 1.89, z + 0.2],
      beside: [x + (left ? 1.3 : -0.35), y + ladderStart + 0.23],
    })
  }

  if (!upper) return berths

  const ladder = x + (left ? 0.96 : -0.055)

  p.box(x + (left ? 0.89 : 0), y + 0.03, 1.88, 0.06, 1.23, 0.06)
  for (const dy of [ladderStart, ladderStart + 0.46])
    p.box(ladder, y + dy, 0.05, 0.045, 0.05, 1.47)

  for (let h = 0.27; h < 1.5; h += 0.3)
    p.box(ladder, y + ladderStart, h, 0.05, 0.5, 0.04)

  return berths
}

export function furnishSharedTableDorm(piece: RoomPiece, w: number, d: number) {
  const frames = piece('bunks')
  const table = piece('shared-study-table')
  const back = -d / 2 + 0.36

  const seats: RoomSeat[] = [],
    berths: Berth[] = []

  table.box(-0.52, back, 0.74, 1.04, 2.2, 0.07)
  for (const x of [-0.47, 0.4])
    for (const y of [back + 0.04, back + 2.08])
      table.box(x, y, 0, 0.07, 0.07, 0.74)

  for (const side of [-1, 1]) {
    const left = side < 0
    const x = left ? -w / 2 + 0.26 : w / 2 - 1.21
    const beds = bedFrame(frames, x, back, left, [0.35, 1.47])
    const chair = side * 1.06

    for (const [i, bed] of beds.entries()) {
      const y = back + 0.56 + 1.08 * i
      const [bx, by] = bed.beside

      table.box(chair - 0.2, y - 0.2, 0, 0.4, 0.4, 0.43)
      seats.push([chair, y, left ? 0 : Math.PI, 0, 0.43])
      // The second chair is at the ladder. That occupant goes first.
      bed.ladderDelay = i === 0 ? 3.4 : 0
      bed.approach = [
        [bx, y],
        [bx, by],
      ]
      berths.push(bed)
    }
  }

  return { seats, berths }
}

export function furnishDorm(
  piece: RoomPiece,
  w: number,
  d: number,
  capacity: number,
) {
  const frames = piece(capacity === 3 ? 'beds' : 'bunks')
  const desks = piece('study-desks')

  const seats: RoomSeat[] = [],
    berths: Berth[] = []

  const back = -d / 2
  const offsets = [-w / 2 + 0.26, w / 2 - 1.23]

  if (capacity !== 4) offsets.splice(1, 0, -0.475)

  for (const x of offsets) {
    berths.push(
      ...bedFrame(
        frames,
        x,
        back + 0.3,
        x < 0,
        capacity === 3 ? [0.35] : [0.35, 1.47],
      ),
    )
  }

  for (const side of [-1, 1]) {
    const edge = side * (w / 2 - 0.53)
    const chair = edge - side * 0.82
    const count = side < 0 ? Math.ceil(capacity / 2) : Math.floor(capacity / 2)

    for (let i = 0; i < count; i++) {
      const yy = d / 2 - 0.66 - (count - 1 - i) * 1.1

      desks.box(edge - 0.3, yy - 0.52, 0.72, 0.6, 1.04, 0.08)
      for (const end of [-0.49, 0.43])
        desks.box(edge - 0.26, yy + end, 0, 0.52, 0.06, 0.72)

      desks.box(chair - 0.2, yy - 0.2, 0, 0.4, 0.4, 0.44)
      seats.push([chair, yy, side < 0 ? Math.PI : 0, 0, 0.44])
    }
  }

  // Enter the cross aisle in front of the beds before turning to the ladder.
  for (const [i, berth] of berths.entries()) {
    const [sx, sy] = seats[i],
      [bx, by] = berth.beside

    const aisle = Math.sign(sx) * 0.76

    // The cross aisle joins two desk rows. Send the nearest chair on
    // each side first, so the middle bunk can be reached from either row.
    if (capacity === 6) berth.ladderDelay = (i % 3) * 2.3

    berth.approach = [
      [aisle, sy],
      [aisle, back + 2.73],
      [bx, back + 2.73],
      [bx, by],
    ]
  }

  const cabinet = capacity === 4 ? 0 : -w / 4

  desks.box(cabinet - 0.42, back + 0.19, 0, 0.84, 0.53, 1.7)

  return { seats, berths }
}

// The glazed screen beside the bathroom separates the sleeping area from
// the recessed wash balcony. Leave its doorway on the central aisle.
function washBalcony(piece: RoomPiece, w: number, back: number) {
  const p = piece('wash-balcony')
  const right = w / 2 - 0.14
  const sill = back + 1.48

  p.box(0.62, sill, 0, right - 0.62, 0.08, 0.85)
  p.box(0.62, sill, 0.85, right - 0.62, 0.06, 0.43, 'g')
  p.box(right - 1.4, back + 0.23, 0.72, 1.36, 0.54, 0.08)
  for (const end of [right - 1.4, right - 0.11]) {
    p.box(end, back + 0.23, 0, 0.07, 0.54, 0.72)
    p.box(end, back + 0.23, 0.8, 0.07, 0.54, 0.12)
  }

  for (const y of [back + 0.23, back + 0.7])
    p.box(right - 1.4, y, 0.8, 1.36, 0.07, 0.12)

  for (const x of [right - 1.18, right - 0.45]) {
    p.box(x, back + 0.25, 0.9, 0.04, 0.04, 0.18)
    p.box(x, back + 0.25, 1.05, 0.04, 0.15, 0.03)
  }

  // The drying rail spans between the bathroom partition and the side wall.
  p.box(-w / 2 + 1.94, back + 0.85, 1.96, w - 2.08, 0.05, 0.05)
}

export function furnishLoftDorm(
  piece: RoomPiece,
  w: number,
  d: number,
  capacity: number,
  balcony: boolean,
) {
  const frames = piece('bunks')
  const desks = piece('loft-desks')
  const bath = piece('ensuite')
  const shelves = piece('study-cubbies')
  const back = -d / 2

  const seats: RoomSeat[] = [],
    berths: Berth[] = []

  // Enter the wet room from the wash balcony, or directly from the bedroom
  // in the Mingli layout.
  const wall = -w / 2 + 0.14

  if (balcony) {
    bath.box(wall, back + 1.48, 0, 1.86, 0.1, 1.28)
    for (const y of [back + 0.12, back + 1.24])
      bath.box(wall + 1.76, y, 0, 0.1, 0.24, 1.28)

    washBalcony(piece, w, back)
  } else {
    bath.box(wall, back + 1.48, 0, 0.7, 0.1, 1.28)
    bath.box(wall + 1.52, back + 1.48, 0, 0.34, 0.1, 1.28)
    bath.box(wall + 1.76, back + 0.12, 0, 0.1, 1.4, 1.28)
  }

  bath.box(wall + 0.14, back + 0.25, 0, 0.46, 0.64, 0.37)
  bath.box(wall + 1.18, back + 0.22, 0.78, 0.5, 0.38, 0.12)
  bath.box(wall + 0.14, back + 0.97, 1.59, 0.2, 0.12, 0.05)

  for (const side of [-1, 1]) {
    const left = side < 0
    const x = left ? -w / 2 + 0.23 : w / 2 - 1.18
    const loft = back + 1.76
    const front = loft + 2.52
    const mixed = capacity === 6

    const frontBerths = bedFrame(
      frames,
      x,
      front,
      left,
      mixed ? [0.35, 1.47] : [1.47],
    )

    const rearBerth = bedFrame(frames, x, loft, left, [1.47])

    const workstations: [number, Berth[]][] = mixed
      ? [[loft, [...frontBerths, ...rearBerth]]]
      : [
          [front, frontBerths],
          [loft, rearBerth],
        ]

    for (const [start, row] of workstations) {
      const edge = left ? x + 0.1 : x + 0.31
      const chair = left ? x + 1.23 : x - 0.28
      const shelf = left ? x + 0.11 : x + 0.6

      desks.box(edge, start + 0.12, 0.73, 0.54, 1.8, 0.07)
      for (const end of [start + 0.12, start + 1.85])
        desks.box(edge, end, 0, 0.5, 0.07, 0.73)

      shelves.box(shelf, start + 0.12, 1.17, 0.24, 1.8, 0.04)

      const width = 1.77 / row.length

      for (let i = 0; i <= row.length; i++)
        shelves.box(shelf, start + 0.12 + i * width, 0.8, 0.24, 0.03, 0.6)

      for (const [i, berth] of row.entries()) {
        const y = start + 0.1 + (i + 0.5) * (1.8 / row.length)

        desks.box(chair - 0.18, y - 0.18, 0, 0.36, 0.36, 0.44)
        seats.push([chair, y, left ? Math.PI : 0, 0, 0.44])

        const [bx, by] = berth.beside
        const aisle = side * 0.48

        berth.approach = [
          [aisle, y],
          [aisle, by],
          [bx, by],
        ]
        berths.push(berth)
      }
    }
  }

  return { seats, berths }
}

// Place recessed balconies against a facade or courtyard. The additional
// clear strip at the opposite end is the approach from the common corridor.
export function placeBalconyRooms(
  rings: PlanPoint[][],
  w: number,
  d: number,
  fits: Fits,
  add: (x: number, y: number, sign: number) => void,
) {
  const taken: PlanPoint[] = []

  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = ring[i - 1],
        [bx, by] = ring[i]

      if (Math.abs(bx - ax) < w + 0.3) continue

      const slope = (by - ay) / (bx - ax)

      if (Math.abs(slope) > 0.35) continue

      const inset = 0.16 + (Math.abs(slope) * w) / 2
      const end = Math.max(ax, bx) - w / 2 - 0.16

      for (let x = Math.min(ax, bx) + w / 2 + 0.16; x <= end; x += 0.4) {
        const surface = ay + (x - ax) * slope

        for (const sign of [1, -1]) {
          const y = surface + sign * (d / 2 + inset)

          if (
            taken.some(
              ([xx, yy]) =>
                Math.abs(x - xx) < w + 0.24 && Math.abs(y - yy) < d + 1.27,
            )
          )
            continue
          if (!fits(x, y + sign * 0.64, w, d + 1.28)) continue

          add(x, y, sign)
          taken.push([x, y])
          break
        }
      }
    }
  }
}
