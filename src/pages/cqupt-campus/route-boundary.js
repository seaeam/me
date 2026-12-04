import { contains } from './model'

// Yard clips its rectangular plate in the renderer. The campus has a concave
// boundary, so a single dash can leave the plate and enter it again.
export function clipRouteSegments(points, boundary) {
  const visible = []

  for (let i = 0; i < points.length; i += 6) {
    const x = points[i],
      h = points[i + 1],
      z = points[i + 2]

    const dx = points[i + 3] - x,
      dh = points[i + 4] - h,
      dz = points[i + 5] - z

    const cuts = [0, 1]
    const alongEdge = []

    for (let j = 1; j < boundary.length; j++) {
      const [ax, az] = boundary[j - 1],
        [bx, bz] = boundary[j]

      if (
        Math.max(az, bz) < Math.min(z, z + dz) ||
        Math.min(az, bz) > Math.max(z, z + dz) ||
        Math.max(ax, bx) < Math.min(x, x + dx) ||
        Math.min(ax, bx) > Math.max(x, x + dx)
      )
        continue

      const ex = bx - ax,
        ez = bz - az

      const cross = dx * ez - dz * ex
      const lateral = (ax - x) * dz - (az - z) * dx

      if (Math.abs(cross) < 1e-10) {
        if (Math.abs(lateral) < 1e-10) alongEdge.push([ax, az, bx, bz])

        continue
      }

      const t = ((ax - x) * ez - (az - z) * ex) / cross
      const u = lateral / cross

      if (t > 0 && t < 1 && u >= 0 && u <= 1) cuts.push(t)
    }

    cuts.sort((a, b) => a - b)
    for (let j = 1; j < cuts.length; j++) {
      const from = cuts[j - 1],
        to = cuts[j]

      if (to - from < 1e-10) continue

      const mid = (from + to) / 2

      const px = x + mid * dx,
        pz = z + mid * dz

      if (
        contains([px, pz], boundary) ||
        alongEdge.some(
          ([ax, az, bx, bz]) =>
            px >= Math.min(ax, bx) &&
            px <= Math.max(ax, bx) &&
            pz >= Math.min(az, bz) &&
            pz <= Math.max(az, bz),
        )
      ) {
        visible.push(
          x + from * dx,
          h + from * dh,
          z + from * dz,
          x + to * dx,
          h + to * dh,
          z + to * dz,
        )
      }
    }
  }

  return visible
}
