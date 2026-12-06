import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { Group } from 'three'
import type { FurniturePart, FurnitureTone } from '../buildings/room-types'

export const forumWidth = 17.4

export const forumDepth = 12.2

export const forumAisleAngle = 0.52

const tierStart = 3.17
const pitch = 1.15
const rise = 0.15
const rows = 5
const extent = 1.19

export function forumTierHeight(x: number, y: number) {
  if (Math.abs(Math.atan2(x, y)) > extent) return 0

  // Blend the body height across each 15 cm riser as a walker changes tread.
  const d = Math.hypot(x, y) - tierStart + 0.09
  const row = Math.floor(d / pitch)
  const blend = Math.min(1, (d - row * pitch) / 0.18)

  return rise * Math.max(0, Math.min(rows, row + blend))
}

// In the university's October 2026 photograph, both side banks turn toward
// the presenter. The row pitch, tier heights and room dimensions are estimates.
export type ForumSeat = {
  x: number
  y: number
  a: number
  r: number
  row: number
}

export function forumFurniture(seats: ForumSeat[]) {
  const hall = new Group()

  const walls = new Part(),
    stage = new Part(),
    lectern = new Part()

  const screens = new Part(),
    tiers = new Part(),
    desks = new Part(),
    chairs = new Part()

  const front = -forumDepth / 2
  const focus = front + 2

  const point = (r: number, a: number, z: number): [number, number, number] => [
    r * Math.sin(a),
    focus + r * Math.cos(a),
    z,
  ]

  function arcBand(
    part: FurniturePart,
    inner: number,
    outer: number,
    bottom: number,
    height: number,
    start: number,
    end: number,
    tone: FurnitureTone,
  ) {
    const count = Math.ceil((end - start) / 0.05)
    const top = bottom + height

    for (let i = 0; i < count; i++) {
      const a = start + ((end - start) * i) / count
      const b = start + ((end - start) * (i + 1)) / count

      part.extrude(
        [
          point(inner, a, bottom),
          point(inner, b, bottom),
          point(outer, b, bottom),
          point(outer, a, bottom),
        ],
        [0, 0, height],
        tone,
        { lines: false },
      )
      for (const radius of [inner, outer])
        part.seg(
          'line',
          W(...point(radius, a, top)),
          W(...point(radius, b, top)),
        )
    }

    for (const endAngle of [start, end])
      part.seg(
        'line',
        W(...point(inner, endAngle, top)),
        W(...point(outer, endAngle, top)),
      )
  }

  // Two openings flank the main screen. The side monitors hang above them.
  for (const [x, width] of [
    [-forumWidth / 2, forumWidth / 2 - 5.8],
    [-4.2, 8.4],
    [5.8, forumWidth / 2 - 5.8],
  ])
    walls.box(x, front, 0, width, 0.16, 3.1)

  for (const [x, width, z, height] of [
    [0, 4.7, 1.0, 2.1],
    [-5, 1.55, 2.12, 0.9],
    [5, 1.55, 2.12, 0.9],
  ]) {
    screens.box(x - width / 2, front + 0.16, z, width, 0.1, height, 'k')
    screens.box(
      x - width / 2 + 0.055,
      front + 0.26,
      z + 0.055,
      width - 0.11,
      0.035,
      height - 0.11,
      'g',
    )
  }

  const platform = [
    [-3.3, front + 0.32, 0],
    [3.3, front + 0.32, 0],
  ]

  for (let i = 0; i <= 18; i++) {
    const angle = (i / 18) * Math.PI

    platform.push([
      3.3 * Math.cos(angle),
      front + 1.8 + 1.45 * Math.sin(angle),
      0,
    ])
  }

  stage.extrude(platform, [0, 0, 0.24], 'n', { seams: false })
  stage.box(3.3, front + 0.45, 0, 0.34, 0.78, 0.12)
  lectern.box(-0.42, front + 1.12, 0.24, 0.84, 0.62, 0.09)
  lectern.box(-0.29, front + 1.17, 0.33, 0.58, 0.46, 0.9, 'k')
  lectern.box(-0.5, front + 1.07, 1.23, 1, 0.67, 0.09)

  const chair = new Part()

  chair.box(-0.18, -0.16, 0, 0.36, 0.33, 0.4)
  chair.box(-0.265, -0.22, 0.4, 0.53, 0.46, 0.08)
  chair.box(-0.26, 0.18, 0.48, 0.52, 0.085, 0.48)

  const support = new Part()

  support.box(-0.24, -0.61, 0, 0.48, 0.07, 0.73)
  for (let row = 0; row < rows; row++) {
    const near = tierStart + pitch * row,
      far = near + pitch

    const r = near + 0.63,
      z = rise * (row + 1)

    arcBand(tiers, near, far, 0, z, -extent, extent, 'n')

    // Keep two full-width radial aisles between the centre and side banks.
    const halfAisle = 0.54 / r

    for (const [lo, hi] of [
      [-extent, -forumAisleAngle - halfAisle],
      [-forumAisleAngle + halfAisle, forumAisleAngle - halfAisle],
      [forumAisleAngle + halfAisle, extent],
    ]) {
      arcBand(desks, r - 0.77, r - 0.53, z + 0.73, 0.07, lo, hi, 'k')

      const places = Math.floor(((hi - lo) * r) / 0.7)

      for (let i = 0; i < places; i++) {
        const a = lo + ((i + 0.5) * (hi - lo)) / places
        const [x, y] = point(r, a, z)

        if (lo < 0 && hi > 0 && (i === 0 || i === places - 1))
          seats.push({ x, y, a, r, row })

        chairs.put(chair, x, y, -a, z)
        if (i % 2 === 0 || i === places - 1) desks.put(support, x, y, -a, z)
      }
    }
  }

  hall.add(
    walls.build('lecture-walls'),
    stage.build('lecture-stage'),
    lectern.build('lecture-lectern'),
    screens.build('forum-screens'),
    tiers.build('forum-tiers'),
    desks.build('lecture-tables'),
    chairs.build('lecture-seats'),
  )

  return hall
}
