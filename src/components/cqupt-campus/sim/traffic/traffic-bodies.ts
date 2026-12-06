import type { Heading, Footprint } from './traffic-types'

// Reserve the actual oriented body at each step, including the tail of a bus.
// Waiting changes that traveller's journey clock. Passengers use their bus's
// clock, so an on-board rider cannot leave a vehicle held at a crossing.
export const roadBodySizes = {
  shuttle: [5.75, 1.38],
  van: [2.65, 1.12],
  car: [2.2, 1.02],
  cycle: [0.96, 0.35],
  student: [0.31, 0.31],
} as const satisfies Record<string, Footprint>

export function bodiesMeet(
  a: Heading,
  sizeA: Footprint,
  b: Heading,
  sizeB: Footprint,
) {
  const dx = b.x - a.x,
    dy = b.y - a.y

  const range = sizeA[0] + sizeA[1] + sizeB[0] + sizeB[1]

  if (Math.abs(dx) > range || Math.abs(dy) > range) return false

  const ax = Math.cos(a.h),
    ay = Math.sin(a.h),
    bx = Math.cos(b.h),
    by = Math.sin(b.h)

  const along = Math.abs(ax * bx + ay * by),
    cross = Math.abs(ax * by - ay * bx)

  return (
    Math.abs(dx * ax + dy * ay) <
      sizeA[0] + along * sizeB[0] + cross * sizeB[1] &&
    Math.abs(dy * ax - dx * ay) <
      sizeA[1] + cross * sizeB[0] + along * sizeB[1] &&
    Math.abs(dx * bx + dy * by) <
      sizeB[0] + along * sizeA[0] + cross * sizeA[1] &&
    Math.abs(dy * bx - dx * by) < sizeB[1] + cross * sizeA[0] + along * sizeA[1]
  )
}
