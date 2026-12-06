import type { SpringSquare } from './spring-square-layout'
import type { Coordinate } from '../../kernel/geo-types'
import type { Elevation } from '../../kernel/model-types'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { contains } from '../../kernel/footprint'
import { terraceOutline, treeWellOutline } from './spring-square-layout'

function fanApron([cx, cy]: Coordinate, elevation: Elevation) {
  const pavement = new Part()
  const origin = [cx + 0.9, cy]

  const at = (r: number, a: number): Coordinate => [
    origin[0] + r * Math.cos(a),
    origin[1] + r * Math.sin(a),
  ]

  const top = (p: Coordinate) => W(...p, elevation(...p) + 0.045)
  const arc = 0.9
  const count = 30
  const angle = (i: number) => arc * ((2 * i) / count - 1)
  const radii = [6.8, 7.13, 10, 10.28, 13.4, 13.88]
  const outline = []

  for (let j = 1; j < radii.length; j++) {
    const inner = radii[j - 1],
      outer = radii[j]

    for (let i = 0; i < count; i++) {
      const a = angle(i),
        b = angle(i + 1)

      const sector = [
        at(inner, a),
        at(outer, a),
        at(outer, b),
        at(inner, b),
      ].map(top)

      pavement.poly(j % 2 ? 'glass' : 'deck', sector)
      pavement.seg(j % 2 ? 'line' : 'detail', sector[1], sector[2])
      if (i % 5 === 0) pavement.seg('detail', sector[0], sector[1])
      if (i === count - 1) pavement.seg('detail', sector[2], sector[3])
    }
  }

  for (let i = 0; i <= count; i++)
    outline.push(at(radii[radii.length - 1], angle(i)))

  for (let i = count; i >= 0; i--) outline.push(at(radii[0], angle(i)))

  return { outline, pavement }
}

// A row of stone can enter and leave the same lawn several times.
// Cut at every ring crossing before placing individual staggered joints.
function pavedSpans(outer: Coordinate[], holes: Coordinate[][], y: number) {
  const intersections = []

  for (const ring of [outer, ...holes]) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length]

      if (y < Math.min(a[1], b[1]) || y >= Math.max(a[1], b[1])) continue

      intersections.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]))
    }
  }

  intersections.sort((a, b) => a - b)

  const spans = []

  for (let i = 1; i < intersections.length; i++) {
    const a = intersections[i - 1],
      b = intersections[i]

    const p = [(a + b) / 2, y]

    if (
      b - a > 0.03 &&
      contains(p, outer) &&
      !holes.some((h) => contains(p, h))
    )
      spans.push([a, b])
  }

  return spans
}

export function plazaPaving(square: SpringSquare, elevation: Elevation) {
  const joints = new Part(),
    edging = new Part()

  const [cx, cy] = square.terraceCenter
  const outline = square.rings[0]
  const { pavement, outline: fan } = fanApron(square.terraceCenter, elevation)
  // Leave a square with a narrow frontage open at the ends of its steps.
  const hasFan = fan.every((p) => contains(p, outline))

  const holes = [
    ...square.lawns,
    terraceOutline(square.terraceCenter),
    ...square.grove.map(treeWellOutline),
  ]

  if (hasFan) holes.push(fan)

  const transpose = (r: Coordinate[]) => r.map<Coordinate>(([x, y]) => [y, x])

  const across = transpose(outline),
    cutAcross = holes.map(transpose)

  function seam(part: Part, ink: string, start: Coordinate, end: Coordinate) {
    const [ax, ay] = start

    const dx = end[0] - ax,
      dy = end[1] - ay

    const steps = Math.ceil(Math.hypot(dx, dy) / 1.2)
    let previous = W(ax, ay, elevation(ax, ay) + 0.04)

    for (let i = 1; i <= steps; i++) {
      const x = ax + (dx * i) / steps,
        y = ay + (dy * i) / steps

      const point = W(x, y, elevation(x, y) + 0.04)

      part.seg(ink, previous, point)
      previous = point
    }
  }

  // A low stone kerb follows each planted island; its full width sits on the lawn side.
  function kerb(lawn: Coordinate[]) {
    const [x, y] = lawn
      .slice(1)
      .reduce(
        ([u, v], p) => [
          u + p[0] / (lawn.length - 1),
          v + p[1] / (lawn.length - 1),
        ],
        [0, 0],
      )

    const inner = lawn.map<Coordinate>(([u, v]) => [
      u + (x - u) * 0.036,
      v + (y - v) * 0.036,
    ])

    for (let i = 1; i < lawn.length; i++) {
      const a = lawn[i - 1],
        b = lawn[i],
        c = inner[i - 1],
        d = inner[i]

      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.9)

      const mix = (p: Coordinate, q: Coordinate, t: number, h: number) => {
        const u = p[0] + (q[0] - p[0]) * t,
          v = p[1] + (q[1] - p[1]) * t

        return W(u, v, elevation(u, v) + h)
      }

      for (let j = 0; j < n; j++) {
        const t = j / n,
          s = (j + 1) / n,
          p = mix(a, b, t, 0.2),
          q = mix(a, b, s, 0.2)

        edging.poly('body', [mix(a, b, t, 0.01), mix(a, b, s, 0.01), q, p])
        edging.poly('deck', [p, q, mix(c, d, s, 0.2), mix(c, d, t, 0.2)])
        edging.seg('line', p, q)
      }
    }
  }

  const row = 2.9,
    slab = 6

  const { minX, minY, maxX, maxY } = square.box

  for (let j = Math.ceil((minY - cy) / row); cy + j * row < maxY; j++) {
    const y = cy + j * row

    for (const [a, b] of pavedSpans(outline, holes, y))
      seam(joints, 'detail', [a, y], [b, y])
  }

  for (
    let k = Math.ceil((minX - cx) / (slab / 2));
    cx + (k * slab) / 2 < maxX;
    k++
  ) {
    const x = cx + (k * slab) / 2

    for (const [a, b] of pavedSpans(across, cutAcross, x)) {
      for (let j = Math.floor((a - cy) / row); cy + j * row < b; j++) {
        if ((j + k) % 2 !== 0) continue

        seam(
          joints,
          'detail',
          [x, Math.max(a, cy + j * row)],
          [x, Math.min(b, cy + (j + 1) * row)],
        )
      }
    }
  }

  for (let i = 1; i < outline.length; i++)
    seam(edging, 'line', outline[i - 1], outline[i])

  for (const lawn of square.lawns) kerb(lawn)

  return [
    joints.build('plaza-paving-joints'),
    edging.build('plaza-stone-edging'),
    ...(hasFan ? [pavement.build('fan-apron')] : []),
  ]
}
