import { Group } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '../post/components/factory-yard/vendor/yard/world/interiors'
import { bench } from '../post/components/factory-yard/vendor/yard/world/ground'
import { bounds, contains } from './model'
import { besideStair } from './stairs'
import { byDoor } from './visit-room'

function desk(p, x, y, z = 0) {
  p.box(x - 0.7, y - 0.38, z + 0.72, 1.4, 0.76, 0.08)
  for (const dx of [-0.65, 0.56])
    for (const dy of [-0.33, 0.25]) p.box(x + dx, y + dy, z, 0.09, 0.09, 0.72)

  p.box(x - 0.23, y + 0.58, z + 0.4, 0.46, 0.44, 0.07)
  p.box(x - 0.21, y + 0.94, z, 0.42, 0.08, 0.84)
  p.box(x - 0.21, y + 0.58, z, 0.42, 0.08, 0.4)
}

function bunk(p, x, y, left) {
  const berths = []

  for (const dx of [0, 0.88])
    for (const dy of [0, 1.96]) p.box(x + dx, y + dy, 0, 0.07, 0.07, 1.98)

  for (const z of [0.35, 1.47]) {
    p.box(x, y, z, 0.95, 2.03, 0.11)
    p.box(x + 0.035, y + 0.035, z + 0.11, 0.88, 1.96, 0.09, 'g')
    p.box(x + 0.12, y + 0.13, z + 0.2, 0.67, 0.38, 0.08)
    berths.push({
      foot: [x + 0.475, y + 1.89, z + 0.2],
      beside: [x + (left ? 1.3 : -0.35), y + 1.67],
    })
  }

  const ladder = x + (left ? 0.96 : -0.055)

  p.box(x + (left ? 0.89 : 0), y + 0.03, 1.88, 0.06, 1.23, 0.06)
  for (const dy of [1.44, 1.9]) p.box(ladder, y + dy, 0.05, 0.045, 0.05, 1.47)

  for (let h = 0.27; h < 1.5; h += 0.3)
    p.box(ladder, y + 1.44, h, 0.05, 0.5, 0.04)

  return berths
}

function room(kind, w, d) {
  const parts = new Map(),
    seats = [],
    berths = []

  function piece(name) {
    if (!parts.has(name)) parts.set(name, new Part())

    return parts.get(name)
  }

  const x = -w / 2,
    y = -d / 2

  if (['dorm', 'home', 'hotel', 'class', 'lab', 'office'].includes(kind)) {
    const p = piece('partitions'),
      th = 0.12,
      h = 1.28

    p.box(x, y, 0, w, th, h)
    p.box(x, y, 0, th, d, h)
    p.box(-x - th, y, 0, th, d, h)
    p.box(x, -y - th, 0, w * 0.5 - 0.62, th, h)
    p.box(0.62, -y - th, 0, w * 0.5 - 0.62, th, h)
  }
  if (['dorm', 'home', 'hotel'].includes(kind)) {
    const beds = piece(kind === 'dorm' ? 'bunks' : 'beds')

    for (const offset of [x + 0.26, -x - 1.23]) {
      if (kind === 'dorm')
        berths.push(...bunk(beds, offset, y + 0.3, offset < 0))
      else {
        beds.box(offset, y + 0.3, 0, 0.98, 2.1, 0.38)
        beds.box(offset + 0.03, y + 0.35, 0.38, 0.92, 1.99, 0.12, 'g')
        beds.box(offset + 0.13, y + 0.41, 0.5, 0.73, 0.32, 0.07)
        berths.push({
          foot: [offset + 0.49, y + 2.19, 0.5],
          beside: [offset + (offset < 0 ? 1.3 : -0.35), y + 1.97],
        })
      }
    }

    const desks = piece('study-desks')

    if (kind === 'dorm') {
      for (const side of [-1, 1]) {
        const edge = side * (w / 2 - 0.53)
        const chair = edge - side * 0.72

        for (const yy of [0.64, 1.74]) {
          desks.box(edge - 0.3, yy - 0.52, 0.72, 0.6, 1.04, 0.08)
          for (const end of [-0.49, 0.43])
            desks.box(edge - 0.26, yy + end, 0, 0.52, 0.06, 0.72)

          desks.box(chair - 0.2, yy - 0.2, 0, 0.4, 0.4, 0.44)
          seats.push([chair, yy, side < 0 ? Math.PI : 0, 0])
        }
      }

      desks.box(-0.42, y + 0.19, 0, 0.84, 0.53, 1.7)
    } else {
      desk(desks, 0, 0.32)
      seats.push([0, 1.12, -Math.PI / 2, 0])
    }
  } else if (kind === 'class') {
    const p = piece('tiered-seating')

    p.box(x + 0.3, y + 0.22, 0, w - 0.6, 0.9, 0.18)
    p.box(x + 0.9, y + 0.24, 0.85, w - 1.8, 0.08, 1.14, 'g')
    p.box(-0.65, y + 0.56, 0.18, 1.3, 0.58, 0.92)

    const rows = Math.floor((d - 2.35) / 1.28),
      perBank = Math.floor((w / 2 - 1.55) / 0.86)

    for (let row = 0; row < rows; row++) {
      const height = row * 0.15,
        yy = y + 1.55 + row * 1.28

      if (height) p.box(x + 0.22, yy - 0.26, 0, w - 0.44, 1.28, height)

      for (const side of [-1, 1]) {
        const bank = perBank * 0.86,
          centre = side * (0.75 + bank / 2)

        p.box(centre - bank / 2, yy, height + 0.7, bank, 0.38, 0.08)
        for (const leg of [-1, 1])
          p.box(centre + leg * (bank / 2 - 0.14), yy, height, 0.08, 0.32, 0.7)

        for (let i = 0; i < perBank; i++) {
          const xx = centre - bank / 2 + (i + 0.5) * 0.86

          p.box(xx - 0.22, yy + 0.55, height, 0.44, 0.44, 0.44)
          p.box(xx - 0.22, yy + 0.94, height + 0.44, 0.44, 0.055, 0.37)
          seats.push([xx, yy + 0.77, -Math.PI / 2, height])
        }
      }
    }
  } else if (kind === 'counter') {
    const p = piece('serving-counter')

    p.box(x + 0.3, y + 0.25, 0, w - 0.6, 0.78, 0.94)
    for (let dx = x + 0.6; dx < -x - 0.6; dx += 0.84)
      p.box(dx, y + 0.35, 0.94, 0.57, 0.51, 0.075, 'k')

    p.box(x + 0.34, y + 1.13, 0.98, w - 0.68, 0.07, 0.44, 'g')
  } else if (kind === 'lunch') {
    const patrons = { dine: [] }

    dining(piece('dining-tables'), patrons, 0, 0, 0, Math.min(w - 1.0, 2.6), 4)
    for (const s of patrons.dine) seats.push([...s.at, s.h, 0])
  } else if (kind === 'reading') {
    const shelf = piece('shelves')

    for (const h of [0.08, 0.55, 1.02, 1.49, 1.96])
      shelf.box(x + 0.35, y + 0.35, h, w - 0.7, 0.55, 0.06)

    for (const xx of [x + 0.35, -x - 0.42])
      shelf.box(xx, y + 0.35, 0, 0.07, 0.55, 2.05)

    for (let xx = x + 0.55; xx < -x - 0.6; xx += 0.24)
      for (let h = 0.14; h < 1.8; h += 0.47)
        shelf.box(xx, y + 0.42, h, 0.17, 0.36, 0.29, 'k')

    desk(piece('reading-desks'), 0, 0.25)
    seats.push([0, 1.05, -Math.PI / 2, 0])
  } else if (kind === 'lab' || kind === 'office') {
    const p = piece(kind === 'lab' ? 'workbenches' : 'office-desks')

    for (const xx of [-w * 0.23, w * 0.23]) {
      desk(p, xx, -0.45)
      p.box(xx - 0.3, -0.65, 0.81, 0.6, 0.08, 0.42, 'g')
      seats.push([xx, 0.35, -Math.PI / 2, 0])
    }

    p.box(x + 0.3, y + 0.3, 0, w - 0.6, 0.6, 0.9)
  } else {
    const p = piece(
      kind === 'clinic'
        ? 'reception'
        : kind === 'gym'
          ? 'sports-benches'
          : 'benches',
    )

    bench(p, 0, 0.4, 's', 0)
    seats.push([0, 0.4, Math.PI / 2, 0])
    if (kind === 'clinic') p.box(x + 0.4, y + 0.28, 0, w - 0.8, 0.68, 0.94)
  }

  return { parts, seats, berths }
}

// A room module is rotated to the building's longest facade. Its perimeter,
// doorway and furniture must all fit inside the shell and avoid the stair bay.
export function roomInterior(b, kind, stairs) {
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

  const bnd = bounds(
    outer.map((p) => [
      (p[0] - origin[0]) * c + (p[1] - origin[1]) * s,
      -(p[0] - origin[0]) * s + (p[1] - origin[1]) * c,
    ]),
  )

  const good = (p) =>
    contains(p, outer) &&
    !holes.some((r) => contains(p, r)) &&
    !(visit && byDoor(visit, ...p)) &&
    !(stairs && besideStair(stairs, ...p))

  const combined = new Map(),
    seats = [],
    beds = new Map()

  function add(template, x, y) {
    const middle = toWorld(x, y)

    for (const [name, part] of template.parts) {
      if (!combined.has(name)) combined.set(name, new Part())

      combined.get(name).put(part, ...middle, h, base)
    }

    for (const [i, [dx, dy, rot, z]] of template.seats.entries()) {
      const seat = [...toWorld(x + dx, y + dy), rot + h, z]

      seats.push(seat)

      const berth = template.berths[i]

      if (!berth) continue

      const [fx, fy, height] = berth.foot,
        [bx, by] = berth.beside

      const aisle = Math.sign(bx) * 0.76

      beds.set(seat, {
        foot: [...toWorld(x + fx, y + fy), height],
        h: Math.PI / 2 + h,
        approach: [
          toWorld(x + aisle, y + dy),
          toWorld(x + aisle, y + by),
          toWorld(x + bx, y + by),
        ],
      })
    }
  }

  const w = kind === 'class' ? 12.4 : kind === 'lunch' ? 4.2 : 5.2,
    d = kind === 'class' ? 8.55 : kind === 'lunch' ? 3.3 : 4.8

  const template = room(kind, w, d)

  const fits = (x, y, ww, dd) => {
    for (let dx = -ww / 2; dx <= ww / 2 + 0.01; dx += ww / 4)
      for (let dy = -dd / 2; dy <= dd / 2 + 0.01; dy += dd / 4)
        if (!good(toWorld(x + dx, y + dy))) return false

    return true
  }

  const taken = []
  let serviceY

  if (kind === 'lunch') {
    const counter = room('counter', 5.2, 2)

    for (
      let y = bnd.minY + 1.4;
      y < bnd.maxY - 1 && serviceY === undefined;
      y += 1.2
    )
      for (let x = bnd.minX + 3; x < bnd.maxX - 2.8; x += 5.6)
        if (fits(x, y, 5.2, 2)) {
          add(counter, x, y)
          serviceY = y
        }
  }

  function furnishRows(template, w, d, dx, dy) {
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

        taken.push({ x, y, w, d })
        add(template, x, y)
      }
  }

  furnishRows(template, w, d, w + 0.38, d + 1.6)
  if (kind === 'class') furnishRows(room(kind, 7.7, 6.35), 7.7, 6.35, 1.65, 1.6)
  // Narrow wings can still accommodate a bench even when a full room cannot fit.
  if (!seats.length) {
    const small = room('foyer', 3, 2)

    for (let y = bnd.minY + 1.2; y < bnd.maxY - 1; y += 2.4)
      for (let x = bnd.minX + 1.7; x < bnd.maxX - 1.5; x += 3.6)
        if (fits(x, y, 3, 2)) add(small, x, y)
  }

  const furniture = new Group()

  furniture.name = 'inside'
  for (const [name, part] of combined) furniture.add(part.build(name))

  return { furniture, seats, beds }
}
