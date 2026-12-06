import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { dining } from '@/pages/post/components/factory-yard/vendor/yard/world/interiors'
import { halfDoor } from '../landmarks/residence-porch'
import type { RoomEntrance } from './interior-layout-types'

export const diningChairOffset = 1.02

export { halfDoor }

export const doorHead = 2.7

export function exteriorDoor(
  part: Part,
  visit: RoomEntrance,
  length: number,
  base: number,
  roof: number,
) {
  const { pos, local } = visit

  const wall = (left: number, right: number, bottom: number, top: number) =>
    part.poly('body', [
      W(...local(left, 0), bottom),
      W(...local(right, 0), bottom),
      W(...local(right, 0), top),
      W(...local(left, 0), top),
    ])

  wall(-pos, -halfDoor, base, roof)
  wall(halfDoor, length - pos, base, roof)
  wall(-halfDoor, halfDoor, base + doorHead, roof)
  for (const side of [-halfDoor, halfDoor]) {
    part.seg(
      'line',
      W(...local(side, 0), base),
      W(...local(side, 0), base + doorHead),
    )
  }

  part.seg(
    'line',
    W(...local(-halfDoor, 0), base + doorHead),
    W(...local(halfDoor, 0), base + doorHead),
  )
}

export function visitTable(visit: RoomEntrance, base: number) {
  const model = new Part(),
    furniture = new Part()

  dining(
    model,
    { dine: [] },
    0,
    diningChairOffset,
    0,
    1.35,
    2,
    diningChairOffset,
  )
  furniture.put(model, ...visit.seat, visit.chairHeading - Math.PI / 2, base)

  return furniture.build('visit-table')
}

// The two foyer chairs and the table run from the visitor's seat along the wall.
export function byVisitTable(visit: RoomEntrance, x: number, y: number) {
  const dx = x - visit.seat[0],
    dy = y - visit.seat[1]

  const along = dx * visit.u[0] + dy * visit.u[1]
  const across = dx * visit.n[0] + dy * visit.n[1]

  return (
    along >= -0.21 &&
    along <= 2 * diningChairOffset + 0.21 &&
    Math.abs(across) <= 0.675
  )
}

export function byDoor(visit: RoomEntrance, x: number, y: number) {
  const dx = x - visit.door[0],
    dy = y - visit.door[1]

  const side = dx * visit.u[0] + dy * visit.u[1],
    depth = dx * visit.n[0] + dy * visit.n[1]

  return Math.abs(side) < 4 && depth > -2 && depth < 5.9
}

export function wallSpans(visit: RoomEntrance, length: number) {
  return [
    [0, visit.pos - halfDoor],
    [visit.pos - halfDoor, visit.pos + halfDoor],
    [visit.pos + halfDoor, length],
  ]
}
