import { Group } from 'three'
import { Part } from '../post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '../post/components/factory-yard/vendor/yard/kernel/iso'
import { Path } from '../post/components/factory-yard/vendor/yard/kernel/path'
import { lampPost } from '../post/components/factory-yard/vendor/yard/world/ground'
import { occupies } from './clearance'
import { flatFace, makeFoundation } from './foundation'
import { stadiumLayout } from './athletics'
import { courtAxes } from './court'
import { contains } from './model'
import { segmentDistance } from './footprint'

export function streetLights(
  { roads, buildings, fields, boundary, elevation },
  visits = [],
) {
  const pedestrian = (use) => ['footway', 'steps', 'path'].includes(use)

  const streets = roads.filter((r) =>
    ['unclassified', 'residential', 'service', 'footway', 'steps'].includes(
      r.use,
    ),
  )

  const clearances = []

  function reserve(points, radius) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]

      clearances.push({
        a,
        b,
        radius,
        left: Math.min(a[0], b[0]) - radius,
        right: Math.max(a[0], b[0]) + radius,
        top: Math.min(a[1], b[1]) - radius,
        bottom: Math.max(a[1], b[1]) + radius,
      })
    }
  }

  // Test both sides of every bend and intersecting path, including paths
  // without lamps. Reserve the approach from the pavement up to each door.
  for (const road of roads)
    reserve(road.points, pedestrian(road.use) ? 3.25 : 4.8)

  for (const visit of visits) reserve(visit.approach, 1.5)

  const plots = [...buildings, ...fields]

  const part = new Part(),
    posts = []

  for (const road of streets) {
    const path = new Path(road.points, 2),
      n =
        road.use === 'steps'
          ? Math.ceil(path.length / 22)
          : Math.floor(path.length / 32)

    for (let i = 0; i < n; i++) {
      const p = path.at(((i + 0.5) * path.length) / n)
      const side = pedestrian(road.use) ? 3.5 : 5.8

      for (const sign of [1, -1]) {
        const ax = sign * Math.sin(p.h),
          ay = -sign * Math.cos(p.h)

        const x = p.x - side * ax,
          y = p.y - side * ay

        if (boundary && !contains([x, y], boundary)) continue
        if (plots.some((b) => occupies([x, y], b, 1))) continue
        if (posts.some(([u, v]) => Math.hypot(x - u, y - v) < 17)) continue
        if (
          clearances.some(
            (r) =>
              x >= r.left &&
              x <= r.right &&
              y >= r.top &&
              y <= r.bottom &&
              segmentDistance(x, y, r.a, r.b) < r.radius,
          )
        )
          continue

        lampPost(part, x, y, ax, ay, elevation(x, y))
        posts.push([x, y, ax, ay])
        break
      }
    }
  }

  return { group: part.build('street-lamps'), posts }
}

export function footballGoals(field, elevation) {
  const { halfLength, point } = stadiumLayout(field)
  const goals = new Group()

  for (const side of [-1, 1]) {
    const [x, y] = point(side * halfLength, 0)
    const back = point(side * (halfLength + 1), 0)

    const goal = new Group(),
      posts = new Part(),
      net = new Part()

    for (const lateral of [-3.72, 3.72]) {
      posts.cylZ(0, lateral, 0, 0.06, 2.5, 12)
      net.seg('line', W(0, lateral, 2.5), W(0.75, lateral, 2.5))
      net.seg('line', W(0.75, lateral, 2.5), W(2, lateral, 0.05))
      for (let row = 1; row <= 8; row++) {
        const t = row / 8

        net.seg(
          'detail',
          W(0, lateral, 2.5 * (1 - t)),
          W(0.75 + 1.25 * t, lateral, 2.5 - 2.45 * t),
        )
      }
    }

    posts.cylY(0, -3.72, 2.5, 0.06, 7.44, 12)
    for (let col = 0; col <= 24; col++) {
      const v = -3.72 + (7.44 * col) / 24

      net.seg('detail', W(0, v, 2.5), W(0.75, v, 2.5))
      net.seg('detail', W(0.75, v, 2.5), W(2, v, 0.05))
    }

    for (let row = 0; row <= 8; row++) {
      const t = row / 8,
        depth = 0.75 + 1.25 * t,
        height = 2.5 - 2.45 * t

      net.seg('detail', W(depth, -3.72, height), W(depth, 3.72, height))
    }

    goal.position.copy(W(x, y, elevation(x, y)))
    goal.rotation.y = -Math.atan2(back[1] - y, back[0] - x)
    goal.add(posts.build('posts'), net.build('net'))
    goals.add(goal)
  }

  return goals
}

function estimatedPools(frame) {
  const { point, ab, bc } = courtAxes(frame)
  const lanes = Math.max(2, Math.round((0.4 * Math.min(ab, bc)) / 2.5))

  return [0.055, 0.545].map((side) => ({
    lanes,
    ring: [
      point(0.055, side),
      point(0.055, side + 0.4),
      point(0.69, side + 0.4),
      point(0.69, side),
      point(0.055, side),
    ],
  }))
}

function laneMarkings(paint, ring, lanes, height) {
  const [a, b, c, d] = ring.slice(0, 4).map((p) => W(...p, height))

  for (let lane = 0; lane < lanes; lane++) {
    const fraction = (lane + 0.5) / lanes
    const near = a.clone().lerp(b, fraction)
    const far = d.clone().lerp(c, fraction)
    const along = far.clone().sub(near).normalize()
    const across = W(-along.z, along.x)

    near.addScaledVector(along, 2)
    far.addScaledVector(along, -2)
    paint.seg('detail', near, far)
    for (const end of [near, far])
      paint.seg(
        'detail',
        end.clone().addScaledVector(across, -0.5),
        end.clone().addScaledVector(across, 0.5),
      )
  }
}

export function swimmingPools(field, elevation) {
  const { foundation, base } = makeFoundation(field, elevation)
  const water = base - 0.13
  const terrace = new Part()
  const markings = new Part()
  const holes = []

  for (const { ring, lanes } of field.poolOutlines ??
    estimatedPools(field.frame)) {
    holes.push(ring)
    flatFace(terrace, [ring], water, 'sea')

    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i]

      terrace.poly('body', [
        W(...a, water),
        W(...b, water),
        W(...b, base),
        W(...a, base),
      ])
      terrace.seg('line', W(...a, base), W(...b, base))
    }

    if (lanes) laneMarkings(markings, ring, lanes, water + 0.015)
  }

  flatFace(terrace, [...field.rings, ...holes], base, 'deck')

  const group = terrace.build('swimming-pools')

  group.add(foundation, markings.build('pool-lane-markings'))

  return { group, base }
}
