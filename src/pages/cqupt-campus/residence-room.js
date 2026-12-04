// Source for the room capacities is linked in the map credits. The furniture
// arrangements and the mix of room types within a storey are illustrative.
export const hallRoomSizes = {
  明志苑1舍: [3, 4, 6],
  明志苑2舍: [6],
  明志苑3舍: [6],
}

function bedFrame(p, x, y, left, double) {
  const berths = []

  for (const dx of [0, 0.88])
    for (const dy of [0, 1.96])
      p.box(x + dx, y + dy, 0, 0.07, 0.07, double ? 1.98 : 0.68)

  for (const z of double ? [0.35, 1.47] : [0.35]) {
    p.box(x, y, z, 0.95, 2.03, 0.11)
    p.box(x + 0.035, y + 0.035, z + 0.11, 0.88, 1.96, 0.09, 'g')
    p.box(x + 0.12, y + 0.13, z + 0.2, 0.67, 0.38, 0.08)
    berths.push({
      foot: [x + 0.475, y + 1.89, z + 0.2],
      beside: [x + (left ? 1.3 : -0.35), y + 1.67],
    })
  }

  if (!double) return berths

  const ladder = x + (left ? 0.96 : -0.055)

  p.box(x + (left ? 0.89 : 0), y + 0.03, 1.88, 0.06, 1.23, 0.06)
  for (const dy of [1.44, 1.9]) p.box(ladder, y + dy, 0.05, 0.045, 0.05, 1.47)

  for (let h = 0.27; h < 1.5; h += 0.3)
    p.box(ladder, y + 1.44, h, 0.05, 0.5, 0.04)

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
    berths.push(...bedFrame(frames, x, back + 0.3, x < 0, capacity !== 3))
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
