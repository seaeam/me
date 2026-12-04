import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { dining } from '../post/components/factory-yard/vendor/yard/world/interiors'

const halfDoor = 1.15
const head = 2.7

export function exteriorDoor(part, visit, length, base, roof) {
  const { pos, local } = visit

  const wall = (left, right, bottom, top) =>
    part.poly('body', [
      W(...local(left, 0), bottom),
      W(...local(right, 0), bottom),
      W(...local(right, 0), top),
      W(...local(left, 0), top),
    ])

  wall(-pos, -halfDoor, base, roof)
  wall(halfDoor, length - pos, base, roof)
  wall(-halfDoor, halfDoor, base + head, roof)
  for (const side of [-halfDoor, halfDoor]) {
    part.seg(
      'line',
      W(...local(side, 0), base),
      W(...local(side, 0), base + head),
    )
  }

  part.seg(
    'line',
    W(...local(-halfDoor, 0), base + head),
    W(...local(halfDoor, 0), base + head),
  )
}

export function visitRamp(visit, base, elevation) {
  const p = new Part()
  const ramp = []

  for (const [side, d] of [
    [-halfDoor, -visit.run],
    [halfDoor, -visit.run],
    [halfDoor, 0],
    [-halfDoor, 0],
  ]) {
    const xy = visit.local(side, d)

    ramp.push(W(...xy, (d === 0 ? base : elevation(...xy)) + 0.04))
  }

  p.poly('deck', ramp)
  for (const [i, j] of [
    [0, 1],
    [1, 2],
    [3, 0],
  ])
    p.seg('line', ramp[i], ramp[j])

  return {
    group: p.build('visit-ramp'),
    height(x, y, distance) {
      if (distance < visit.gate - visit.run || distance === undefined)
        return elevation(x, y)
      if (distance >= visit.gate) return base

      const dx = x - visit.door[0],
        dy = y - visit.door[1]

      const across = Math.max(
        0,
        Math.min(1, 0.5 + (dx * visit.u[0] + dy * visit.u[1]) / (2 * halfDoor)),
      )

      const along = Math.max(
        0,
        Math.min(1, 1 + (dx * visit.n[0] + dy * visit.n[1]) / visit.run),
      )

      // The quad's two triangles meet on its near-left to far-right diagonal.
      return (
        (1 - Math.max(across, along)) * ramp[0].y +
        Math.max(0, across - along) * ramp[1].y +
        along * ramp[2].y
      )
    },
  }
}

export function visitTable(visit, base) {
  const model = new Part(),
    furniture = new Part()

  dining(model, { dine: [] }, 0, 0.85, 0, 1.35, 2)
  furniture.put(model, ...visit.seat, visit.chairHeading - Math.PI / 2, base)

  return furniture.build('visit-table')
}

// The two foyer chairs and the table run from the visitor's seat along the wall.
export function byVisitTable(visit, x, y) {
  const dx = x - visit.seat[0],
    dy = y - visit.seat[1]

  const along = dx * visit.u[0] + dy * visit.u[1]
  const across = dx * visit.n[0] + dy * visit.n[1]

  return along >= -0.21 && along <= 1.91 && Math.abs(across) <= 0.675
}

export function byDoor(visit, x, y) {
  const dx = x - visit.door[0],
    dy = y - visit.door[1]

  const side = dx * visit.u[0] + dy * visit.u[1],
    depth = dx * visit.n[0] + dy * visit.n[1]

  return Math.abs(side) < 4 && depth > -2 && depth < 5.9
}

export function wallSpans(visit, length) {
  return [
    [0, visit.pos - halfDoor],
    [visit.pos - halfDoor, visit.pos + halfDoor],
    [visit.pos + halfDoor, length],
  ]
}
