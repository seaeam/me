import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { contains } from '../../kernel/footprint'
import type { Coordinate } from '../../kernel/geo-types'
import type { CampusBuilding } from '../../kernel/model-types'

interface StairBay {
  x: number
  y: number
  run: number
  steps: number
  width: number
  storey: number
  length: number
  hole: Coordinate[]
}

type StairFootprint = Pick<
  CampusBuilding,
  'rings' | 'box' | 'center' | 'name' | 'sportsFloors'
>

interface LobbyVisit {
  seat: readonly number[]
  door: Coordinate
}

// An illustrative return stair shared by the public room models. Leave
// enough slab at both ends to turn between flights on successive storeys.
export function stairBay(
  place: StairFootprint,
  storey: number,
  visit?: LobbyVisit,
): StairBay | undefined {
  const steps = Math.max(4, Math.ceil(storey / (2 * 0.18)))

  const run = steps * 0.29,
    width = 2.8,
    length = run + 1.25

  const radius = Math.hypot(length / 2 + 1.2, width / 2 + 0.65)
  const { rings, box, center } = place

  // Keep the middle of the auditorium available for uninterrupted sightlines.
  const target =
    place.name === '学术报告厅'
      ? (visit?.door ?? rings[0][0])
      : place.sportsFloors
        ? rings[0][0]
        : center

  const sides = rings.flatMap((r) => r.slice(1).map((b, i) => [r[i], b]))

  let closest = Infinity,
    bay: StairBay | undefined

  for (let cx = box.minX + radius; cx <= box.maxX - radius; cx += 3)
    for (let cy = box.minY + radius; cy <= box.maxY - radius; cy += 3) {
      const d = Math.hypot(cx - target[0], cy - target[1])

      if (
        d >= closest ||
        !contains([cx, cy], rings[0]) ||
        rings.slice(1).some((r) => contains([cx, cy], r))
      )
        continue
      if (
        visit &&
        Math.hypot(cx - visit.seat[0], cy - visit.seat[1]) < radius + 3
      )
        continue

      const clear = sides.every(([[x, y], [bx, by]]) => {
        const dx = bx - x,
          dy = by - y

        const t = Math.max(
          0,
          Math.min(
            1,
            ((cx - x) * dx + (cy - y) * dy) / (dx * dx + dy * dy || 1),
          ),
        )

        return Math.hypot(cx - x - t * dx, cy - y - t * dy) > radius
      })

      if (!clear) continue

      closest = d

      const x = cx - length / 2,
        y = cy - width / 2

      bay = {
        x,
        y,
        run,
        steps,
        width,
        storey,
        length,
        hole: [
          [x, y],
          [x + length, y],
          [x + length, y + width],
          [x, y + width],
          [x, y],
        ],
      }
    }

  return bay
}

export function stairFlight(bay: StairBay, base: number) {
  const { x, y, run, steps, width, storey } = bay

  const p = new Part(),
    depth = run / steps,
    rise = storey / (2 * steps)

  const half = width / 2

  for (let i = 0; i < steps; i++) {
    const lower = base + i * rise,
      upper = base + (steps + i) * rise

    p.box(x + i * depth, y, lower - 0.13, depth, half - 0.06, rise + 0.13)
    p.box(
      x + run - (i + 1) * depth,
      y + half + 0.06,
      upper - 0.13,
      depth,
      half - 0.06,
      rise + 0.13,
    )
  }

  p.box(x + run, y, base + storey / 2 - 0.15, 1.25, width, 0.15)
  for (const [side, z0, z1] of [
    [0.04, base + rise, base + storey / 2],
    [width - 0.04, base + storey, base + storey / 2 + rise],
  ]) {
    const h = (u: number) => z0 + (z1 - z0) * u

    for (let i = 0; i <= 4; i++) {
      const u = i / 4

      p.seg(
        'line',
        W(x + u * run, y + side, h(u)),
        W(x + u * run, y + side, h(u) + 0.85),
      )
    }

    p.seg(
      'line',
      W(x, y + side, h(0) + 0.85),
      W(x + run, y + side, h(1) + 0.85),
    )
  }

  for (const side of [0, width])
    p.seg(
      'line',
      W(x + run, y + side, base + storey / 2 + 0.85),
      W(x + run + 1.2, y + side, base + storey / 2 + 0.85),
    )

  return p.build('stair-flight')
}

export function besideStair(bay: StairBay, x: number, y: number) {
  return (
    x >= bay.x - 2.55 &&
    x <= bay.x + bay.length + 1.9 &&
    y >= bay.y - 2 &&
    y <= bay.y + bay.width + 2
  )
}

export function stairWalk(bay: StairBay, levels: number) {
  const { x, y, run, steps, width, storey } = bay

  const margin = 0.55,
    first = width / 4,
    second = (3 * width) / 4,
    cross = second - first

  const leg = run + 2 * margin,
    length = 2 * (leg + cross),
    total = length * (levels - 1)

  const stepDepth = run / steps,
    rise = storey / (2 * steps),
    speed = 0.88

  function pointAt(s: number) {
    let dx, dy, h, height

    if (s < leg) {
      dx = s - margin
      dy = first
      h = 0
      height =
        Math.min(steps, Math.max(0, Math.floor(dx / stepDepth) + 1)) * rise
    } else if (s < leg + cross) {
      dx = run + margin
      dy = first + s - leg
      h = Math.PI / 2
      height = storey / 2
    } else if (s < 2 * leg + cross) {
      dx = run + margin - (s - leg - cross)
      dy = second
      h = Math.PI
      height =
        storey / 2 +
        Math.min(steps, Math.max(0, Math.floor((run - dx) / stepDepth) + 1)) *
          rise
    } else {
      dx = -margin
      dy = second - (s - 2 * leg - cross)
      h = -Math.PI / 2
      height = storey
    }

    return { x: x + dx, y: y + dy, h, z: height }
  }

  // The upper landing moves with the upper slab in an exploded view.
  // End the flight there, then show only the walk across that landing.
  const landingAt = 2 * leg + cross - margin

  const segment = (start: number, end: number, base: number) => ({
    length: end - start,
    at: (d: number) => pointAt(start + d),
    heightAt: (d: number) => pointAt(start + d).z - base,
  })

  const flight = segment(0, landingAt, 0)
  const landing = segment(landingAt, length, storey)

  return (time: number) => {
    const phase = (((time * speed) % (2 * total)) + 2 * total) % (2 * total)
    const descending = phase > total
    const d = descending ? 2 * total - phase : phase
    const level = Math.min(levels - 2, Math.floor(d / length))
    const s = d - level * length
    const arrived = s >= landingAt
    const route = arrived ? landing : flight
    const distance = arrived ? s - landingAt : s
    const p = route.at(distance)

    return {
      ...p,
      z: level * storey + p.z,
      h: p.h + (descending ? Math.PI : 0),
      floor: level + (arrived ? 2 : 1),
      route,
      distance,
      returning: descending,
      speed,
      activity: descending ? 'descending' : 'ascending',
    }
  }
}
