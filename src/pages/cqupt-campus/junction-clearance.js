import { limitPace, safeSpeed, standstillGap } from './car-following'

const farEdge = 7

// Distance is measured at the centre of the vehicle. Keep its nose outside
// the turning area until the junction has room for it.
export const approachDistance = (halfLength) => 15 + halfLength

export const exitDistance = (halfLength) => farEdge + halfLength

// If a bus cannot stop between a bend and the next crossing, both must be
// clear before it enters either one. Keep each movement's own swept box.
function reservationRanges(gates, halfLength) {
  const entry = approachDistance(halfLength)
  const ranges = []
  let area

  for (const gate of gates) {
    const start = gate.distance - entry,
      end = gate.distance + exitDistance(halfLength)

    if (!area || start > area.end) area = { start, end }
    else area.end = Math.max(area.end, end)

    ranges.push({ gate, area })
  }

  return ranges
}

// Orient the swept box with the junction so parallel lanes stay distinct.
export function sweptLane(path, distance, [halfLength, halfWidth]) {
  const samples = []
  const origin = path.at(distance)

  const cos = Math.cos(origin.h),
    sin = Math.sin(origin.h)

  let left = Infinity,
    right = -Infinity,
    low = Infinity,
    high = -Infinity

  for (
    let d = -Math.ceil(approachDistance(halfLength));
    d <= exitDistance(halfLength);
    d += 0.5
  ) {
    const p = path.at(Math.max(0, Math.min(path.length, distance + d)))

    samples.push(p)

    const dx = p.x - origin.x,
      dy = p.y - origin.y

    const x = dx * cos + dy * sin,
      y = dy * cos - dx * sin

    const along = Math.abs(Math.cos(p.h - origin.h)),
      across = Math.abs(Math.sin(p.h - origin.h))

    const halfX = halfLength * along + halfWidth * across,
      halfY = halfWidth * along + halfLength * across

    left = Math.min(left, x - halfX)
    right = Math.max(right, x + halfX)
    low = Math.min(low, y - halfY)
    high = Math.max(high, y + halfY)
  }

  const x = (left + right) / 2,
    y = (low + high) / 2

  // Park the rear at the far edge and reserve the following gap at the nose.
  const clear = path.at(
    Math.min(path.length, distance + exitDistance(halfLength)),
  )

  const margin = standstillGap / 2

  return {
    x: origin.x + x * cos - y * sin,
    y: origin.y + x * sin + y * cos,
    h: origin.h,
    samples,
    exit: {
      x: clear.x + margin * Math.cos(clear.h),
      y: clear.y + margin * Math.sin(clear.h),
      h: clear.h,
      size: [halfLength + margin, halfWidth],
    },
    size: [(right - left) / 2 + 0.08, (high - low) / 2 + 0.08],
  }
}

export function junctionReservations(road, bodiesMeet, waitChain) {
  const junctions = new Map()
  const laneBoxes = new WeakMap()
  const laneRanges = new WeakMap()
  const movementConflicts = new WeakMap()

  function crossingBox(gate, path, size) {
    if (!laneBoxes.has(path)) laneBoxes.set(path, new Map())

    const lane = laneBoxes.get(path)

    if (!lane.has(gate)) lane.set(gate, new Map())

    const sizes = lane.get(gate)

    if (!sizes.has(size)) sizes.set(size, sweptLane(path, gate.distance, size))

    return sizes.get(size)
  }

  function movementsOverlap(box, size, held, otherSize) {
    if (!bodiesMeet(box, box.size, held, held.size)) return false
    // The outer box can cover both lanes of a bend. Reserve it only when
    // the two swept vehicle bodies can actually touch.
    if (!movementConflicts.has(box)) movementConflicts.set(box, new WeakMap())

    const pairs = movementConflicts.get(box)

    if (!pairs.has(held))
      pairs.set(
        held,
        box.samples.some((a) =>
          held.samples.some((b) => bodiesMeet(a, size, b, otherSize)),
        ),
      )

    return pairs.get(held)
  }

  function sharesMovement(path, gate, held) {
    return (
      (path === held.path && gate === held.gate) ||
      (gate.movement && gate.movement === held.gate.movement)
    )
  }

  function exitBlocker(vehicle, { exit }) {
    return road.find(
      (other) =>
        other !== vehicle &&
        !other.pose.hidden &&
        other.pose.speed < 0.1 &&
        bodiesMeet(exit, exit.size, other.pose, other.size),
    )
  }

  function junctionBlocker(t, next, pace) {
    const path = next.road ?? t.actor.path
    const gates = path?.conflicts ?? path?.junctions

    if (!gates?.length) return null

    const approaching = []

    if (!laneRanges.has(gates)) laneRanges.set(gates, new Map())

    const ranges = laneRanges.get(gates)

    if (!ranges.has(t.size))
      ranges.set(t.size, reservationRanges(gates, t.size[0]))

    const along = next.roadAlong ?? next.distance
    const look = pace ? next.speed + next.speed ** 2 / 5 + 1 : 0

    for (const { gate, area } of ranges.get(t.size)) {
      const gap = gate.distance - along

      if (
        along + look < area.start ||
        along > gate.distance + exitDistance(t.size[0])
      )
        continue

      if (!junctions.has(gate.key))
        junctions.set(gate.key, { owners: new Map(), waiting: new Map() })

      const { owners, waiting } = junctions.get(gate.key)
      const box = crossingBox(gate, path, t.size)

      let conflict

      for (const [other, held] of owners) {
        if (other === t) continue

        const p = other.pose
        const position = p.roadAlong ?? p.distance

        // A bus yielding inside the reserved approach still occupies it.
        // An opposing turn must leave room for its nose to move off again.
        if (
          p.hidden ||
          (p.road ?? other.actor.path) !== held.path ||
          position > held.gate.distance + exitDistance(other.size[0]) ||
          position < held.area.start - 1
        ) {
          owners.delete(other)
          continue
        }
        // A convoy using the same directed road edges is already separated by
        // its bumper gaps. Crossing and merging movements still need the box.
        if (sharesMovement(path, gate, held)) continue
        if (movementsOverlap(box, t.size, held.box, other.size)) {
          conflict = other
          break
        }
      }

      // A stream of cars must leave a gap for a conflicting movement that
      // has already reached its stop line. Vehicles inside finish clearing.
      const position = t.pose.roadAlong ?? t.pose.distance
      const atLine = Math.abs(position - area.start) <= 1

      if (
        !gate.bend &&
        !conflict &&
        !owners.has(t) &&
        position <= area.start + 1
      ) {
        for (const [other, request] of waiting) {
          if (other === t) break

          const p = other.pose

          if (
            p.hidden ||
            (p.road ?? other.actor.path) !== request.path ||
            Math.abs((p.roadAlong ?? p.distance) - request.area.start) > 1
          ) {
            waiting.delete(other)
            continue
          }
          if (
            !sharesMovement(path, gate, request) &&
            movementsOverlap(box, t.size, request.box, other.size) &&
            !waitChain?.(other, t) &&
            !exitBlocker(other, request.box)
          ) {
            conflict = other
            break
          }
        }
      }
      if (!gate.bend && conflict && atLine && !owners.has(t))
        waiting.set(t, { box, gate, path, area })

      if (!gate.bend && !conflict && gap > 4) conflict = exitBlocker(t, box)

      if (conflict) {
        const room = area.start - (t.pose.roadAlong ?? t.pose.distance)

        if (!pace || !(room > 0)) return conflict

        limitPace(pace, safeSpeed(room - 0.2, 0), conflict, 'yielding')
      } else if (along >= area.start)
        approaching.push({ owners, waiting, box, gate, area })
    }

    // Acquire adjacent junctions together, once their exits are clear.
    for (const { owners, waiting, box, gate, area } of approaching) {
      waiting.delete(t)
      owners.set(t, { box, gate, path, area })
    }

    return null
  }

  function intersects(path, gate, size, other) {
    if (sharesMovement(path, gate, other)) return true

    return movementsOverlap(
      crossingBox(gate, path, size),
      size,
      crossingBox(other.gate, other.path, other.size),
      other.size,
    )
  }

  return Object.assign(junctionBlocker, { intersects })
}
