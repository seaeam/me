// Distance is measured at the centre of the vehicle. Keep its nose outside
// the turning area until the junction has room for it.
export const approachDistance = (halfLength) => 15 + halfLength

// Orient the swept box with the junction so parallel lanes stay distinct.
export function sweptLane(path, distance, [halfLength, halfWidth]) {
  const origin = path.at(distance)

  const cos = Math.cos(origin.h),
    sin = Math.sin(origin.h)

  let left = Infinity,
    right = -Infinity,
    low = Infinity,
    high = -Infinity

  for (let d = -Math.ceil(approachDistance(halfLength)); d <= 7; d += 0.5) {
    const p = path.at(Math.max(0, Math.min(path.length, distance + d)))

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

  return {
    x: origin.x + x * cos - y * sin,
    y: origin.y + x * sin + y * cos,
    h: origin.h,
    size: [(right - left) / 2 + 0.08, (high - low) / 2 + 0.08],
  }
}
