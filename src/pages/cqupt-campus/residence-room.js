// Source for the room capacities is linked in the map credits. The furniture
// arrangements and the mix of room types within a storey are illustrative.
export const mingliRoomSizes = Object.fromEntries(
  Array.from({ length: 9 }, (_, i) => ['明理苑' + (i + 1) + '舍', [6]]),
)

export const hallRoomSizes = {
  ...mingliRoomSizes,
  明志苑1舍: [3, 4, 6],
  明志苑2舍: [6],
  明志苑3舍: [6],
}

function bedFrame(p, x, y, left, tiers) {
  const upper = tiers.includes(1.47)
  const ladderStart = upper && tiers.length === 1 ? 1.84 : 1.44
  const berths = []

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

export function furnishDorm(piece, w, d, capacity) {
  const frames = piece(capacity === 3 ? 'beds' : 'bunks')
  const desks = piece('study-desks')

  const seats = [],
    berths = []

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
    const chair = edge - side * 0.72
    const count = side < 0 ? Math.ceil(capacity / 2) : Math.floor(capacity / 2)

    for (let i = 0; i < count; i++) {
      const yy = d / 2 - 0.66 - (count - 1 - i) * 1.1

      desks.box(edge - 0.3, yy - 0.52, 0.72, 0.6, 1.04, 0.08)
      for (const end of [-0.49, 0.43])
        desks.box(edge - 0.26, yy + end, 0, 0.52, 0.06, 0.72)

      desks.box(chair - 0.2, yy - 0.2, 0, 0.4, 0.4, 0.44)
      seats.push([chair, yy, side < 0 ? Math.PI : 0, 0])
    }
  }

  // Enter the cross aisle in front of the beds before turning to the ladder.
  for (const [i, berth] of berths.entries()) {
    const [sx, sy] = seats[i],
      [bx, by] = berth.beside

    const aisle = Math.sign(sx) * 0.76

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

// Four upper berths run along the side walls. At the window end, the
// lower pair gives way to two shared desks beneath the loft frames.
export function furnishMingliDorm(piece, w, d) {
  const frames = piece('bunks')
  const desks = piece('loft-desks')
  const bath = piece('ensuite')
  const shelves = piece('study-cubbies')
  const back = -d / 2

  const seats = [],
    berths = []

  // Wet room at the far end. Its door opens onto the clear centre aisle.
  const wall = -w / 2 + 0.14

  bath.box(wall, back + 1.48, 0, 0.7, 0.1, 1.28)
  bath.box(wall + 1.52, back + 1.48, 0, 0.34, 0.1, 1.28)
  bath.box(wall + 1.76, back + 0.12, 0, 0.1, 1.4, 1.28)
  bath.box(wall + 0.14, back + 0.25, 0, 0.46, 0.64, 0.37)
  bath.box(wall + 1.18, back + 0.22, 0.78, 0.5, 0.38, 0.12)
  bath.box(wall + 0.14, back + 0.97, 1.59, 0.2, 0.12, 0.05)

  for (const side of [-1, 1]) {
    const left = side < 0
    const x = left ? -w / 2 + 0.23 : w / 2 - 1.18
    const loft = back + 1.76
    const bunk = loft + 2.52

    const row = [
      ...bedFrame(frames, x, bunk, left, [0.35, 1.47]),
      ...bedFrame(frames, x, loft, left, [1.47]),
    ]

    const edge = left ? x + 0.1 : x + 0.31
    const chair = left ? x + 1.23 : x - 0.28

    desks.box(edge, loft + 0.12, 0.73, 0.54, 1.8, 0.07)
    for (const end of [loft + 0.12, loft + 1.85])
      desks.box(edge, end, 0, 0.5, 0.07, 0.73)

    const shelf = left ? x + 0.11 : x + 0.6

    shelves.box(shelf, loft + 0.12, 1.17, 0.24, 1.8, 0.04)
    for (let i = 0; i <= 3; i++)
      shelves.box(shelf, loft + 0.12 + i * 0.59, 0.8, 0.24, 0.03, 0.6)

    for (const [i, berth] of row.entries()) {
      const y = loft + 0.4 + 0.6 * i

      desks.box(chair - 0.18, y - 0.18, 0, 0.36, 0.36, 0.44)
      seats.push([chair, y, left ? Math.PI : 0, 0])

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

  return { seats, berths }
}
