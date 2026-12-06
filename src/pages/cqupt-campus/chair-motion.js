import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'

// Height of the underside of Yard's seated thighs in the model's local frame.
export const seatedThigh = 0.79

export function sittingDrop(seatHeight = 0.45, scale = 1) {
  return seatedThigh - seatHeight / scale
}

export const indoorPace = 1.35

export const chairFront = 0.28

const rising = 0.65

export const chairTime = rising + 0.55

export function chairPoint([x, y, h], forward, side = 0) {
  return [
    x + Math.cos(h) * forward - Math.sin(h) * side,
    y + Math.sin(h) * forward + Math.cos(h) * side,
  ]
}

function ease(value) {
  const k = Math.max(0, Math.min(1, value))

  return k * k * (3 - 2 * k)
}

// The same transfer runs backwards on arrival. Both feet are in front of
// the seat while the hips lower, and the turn happens while standing still.
export function chairTransfer(seconds, facing, walkHeading) {
  const bend = 1 - ease(seconds / rising)
  const turn = ease((seconds - rising) / (chairTime - rising))
  const angle = walkHeading - facing

  return {
    bend,
    distance: chairFront * (1 - bend),
    h: facing + turn * Math.atan2(Math.sin(angle), Math.cos(angle)),
  }
}

// Keep the first segment straight so the route marker follows the hips.
// A desk with its aisle behind the chair needs a detour around one side.
export function chairPath(seat, aisle, radius = 0.08) {
  const [x, y, h] = seat
  const forward = ([u, v]) => (u - x) * Math.cos(h) + (v - y) * Math.sin(h)
  const lateral = ([u, v]) => (v - y) * Math.cos(h) - (u - x) * Math.sin(h)
  const front = chairPoint(seat, chairFront)
  const first = aisle[0]
  const side = lateral(first)
  const around = Math.abs(side) < 0.26
  const next = around ? aisle.find((p) => Math.abs(lateral(p)) > 0.1) : null
  const offset = around ? (next ? -Math.sign(lateral(next)) : 1) * 0.36 : side
  const corners = [seat, front, chairPoint(seat, chairFront, offset)]

  if (around) corners.push(chairPoint(seat, forward(first), offset))

  return new Path([...corners, ...aisle], (p) => (p === front ? 0 : radius))
}

export function chairWalk(path, facing, seconds, returning, pace) {
  if (seconds < chairTime) {
    const h = path.at(chairFront + 0.001).h + (returning ? Math.PI : 0)

    return { ...chairTransfer(seconds, facing, h), speed: 0 }
  }

  const distance = Math.min(
    path.length,
    chairFront + (seconds - chairTime) * pace,
  )

  return {
    distance,
    h: path.at(distance).h + (returning ? Math.PI : 0),
    bend: 0,
    speed: distance < path.length ? pace : 0,
  }
}
