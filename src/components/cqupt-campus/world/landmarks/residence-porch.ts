import type { Doorway } from '../../sim/traffic/visit-types'

export const halfDoor = 1.15

export const bayOuter = 2.9

export const bayDepth = (paired: boolean) => (paired ? 0.95 : 1.03)

export const planter = { side: 2.2, front: 1.52, radius: 0.31 }

export function clearResidencePorch(
  visit: Doorway,
  x: number,
  y: number,
  radius = 0.32,
) {
  const dx = x - visit.door[0],
    dy = y - visit.door[1]

  if (Math.abs(dx) > 6 + radius || Math.abs(dy) > 6 + radius) return true

  const side = -dx * visit.n[1] + dy * visit.n[0]
  const front = -dx * visit.n[0] - dy * visit.n[1]
  const paired = visit.place.formerNumber === 9
  const lateral = paired ? Math.abs(side) : side
  const depth = bayDepth(paired)

  return (
    Math.hypot(
      Math.max(halfDoor - lateral, 0, lateral - bayOuter),
      Math.max(-front, 0, front - depth),
    ) >= radius &&
    Math.hypot(lateral - planter.side, front - planter.front) >=
      planter.radius + radius
  )
}
