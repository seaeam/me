import type { Coordinate } from '../../kernel/geo-types'
import type { plane } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { contains } from '../../kernel/footprint'

export function towerFront(ring: Coordinate[]) {
  // The public footprint covers the podium. Fit the photographed elevation
  // to a broad, outward-facing edge of the estimated tower setback.
  const edges = ring.slice(1).map((b, i) => {
    const a = ring[i],
      dx = b[0] - a[0],
      dy = b[1] - a[1]

    const length = Math.hypot(dx, dy)

    const ux = dx / length,
      uy = dy / length

    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]

    const side = contains([mid[0] + 0.01 * uy, mid[1] - 0.01 * ux], ring)
      ? -1
      : 1

    const nx = uy * side,
      ny = -ux * side

    return {
      a,
      length,
      ux,
      uy,
      nx,
      ny,
      exposure: (nx + ny) * length,
      index: i + 1,
    }
  })

  const face = edges.reduce((a, b) => (a.exposure > b.exposure ? a : b))

  const ends = [
    edges[(face.index - 2 + edges.length) % edges.length],
    edges[face.index % edges.length],
  ]

  const end = ends.reduce((a, b) => (a.exposure > b.exposure ? a : b))

  return { ...face, end: end.index }
}

export function towerWindows(
  part: Part,
  face: ReturnType<typeof plane>,
  width: number,
  levels: number,
  storey: number,
  lift: number,
  endWall: boolean,
) {
  if (width < 1) return

  const span = endWall ? Math.min(1.2, width * 0.2) : width - 0.8
  const start = (width - span) / 2
  const panes = Math.max(1, Math.round(span / 1.35))

  for (let i = 0; i < levels; i++) {
    const sill = (i + 0.18) * storey,
      h = storey * 0.57

    const pitch = span / panes

    for (let pane = 0; pane < panes; pane++) {
      const x = start + pane * pitch
      const material = (pane + 3 * i) % 7 === 0 ? 'window' : 'glass'

      part.fill2(face, x, sill, pitch, h, material, lift)
      if (pane) part.draw(face, [x, sill, x, sill + h], 'detail', lift * 1.25)
    }

    part.rect2(face, start, sill, span, h, 'detail', lift * 1.25)
  }
}

export function towerCrown(front: ReturnType<typeof towerFront>, roof: number) {
  const part = new Part()
  const { a, length, ux, uy, nx, ny } = front

  const at = (x: number, out: number, z: number) =>
    W(a[0] + x * ux + out * nx, a[1] + x * uy + out * ny, roof + z)

  const eave = 1.35,
    base = 0.14,
    high = 2.15,
    end = length + 0.32

  const top = [
    at(-0.32, -1.2, high),
    at(end, -1.2, high),
    at(end, eave, high),
    at(-0.32, eave, high),
  ]

  part.poly('deck', top)
  top.forEach((p, i) => part.seg('line', p, top[(i + 1) % 4]))
  part.poly('body', [
    at(-0.32, eave, high - 0.28),
    at(end, eave, high - 0.28),
    top[2],
    top[3],
  ])

  const bays = Math.max(2, Math.round(length / 2.7))

  for (let i = 0; i < bays; i++) {
    const x = (i * length) / bays,
      next = ((i + 1) * length) / bays

    part.seg('line', at(x, eave, high - 0.28), at((x + next) / 2, eave, base))
    part.seg(
      'line',
      at((x + next) / 2, eave, base),
      at(next, eave, high - 0.28),
    )
    part.seg('line', at(x, -0.1, 0), at(x, eave, high - 0.28))
  }

  part.seg('line', at(0, eave, base), at(length, eave, base))
  for (const x of [0.25, length - 0.25])
    part.seg('line', at(x, -0.6, high), at(x, -0.6, 4.8))

  return part.build('tower-crown')
}
