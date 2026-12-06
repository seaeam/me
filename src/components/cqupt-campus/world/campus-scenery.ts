import type { Coordinate } from '../kernel/geo-types'
import type { CampusModel, CampusField, Elevation } from '../kernel/model-types'
import type { Visit } from '../sim/traffic/visit-types'
import type { Basin } from './sports/field-types'
import { Group } from 'three'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { CampusPath as Path } from '../sim/traffic/campus-path'
import { lampPost } from '@/pages/post/components/factory-yard/vendor/yard/world/ground'
import { occupies } from '../kernel/clearance'
import { flatFace, makeFoundation } from './buildings/foundation'
import { stadiumLayout } from './sports/athletics'
import {
  poolBasins,
  poolFreeboard,
  poolLanes,
} from '../sim/activities/swimming'
import { poolEquipment } from './sports/pool-equipment'
import { contains } from '../kernel/model'
import { segmentDistance } from '../kernel/footprint'

export type LampPost = [
  x: number,
  y: number,
  directionX: number,
  directionY: number,
]

interface Clearance {
  a: Coordinate
  b: Coordinate
  radius: number
  left: number
  right: number
  top: number
  bottom: number
}

export function streetLights(
  {
    roads,
    buildings,
    fields,
    boundary,
    elevation,
  }: Pick<
    CampusModel,
    'roads' | 'buildings' | 'fields' | 'boundary' | 'elevation'
  >,
  visits: readonly Pick<Visit, 'approach'>[] = [],
) {
  const pedestrian = (use?: string) =>
    ['footway', 'steps', 'path'].includes(use ?? '')

  const streets = roads.filter((r) =>
    ['unclassified', 'residential', 'service', 'footway', 'steps'].includes(
      r.use ?? '',
    ),
  )

  const clearances: Clearance[] = []

  function reserve(points: Coordinate[], radius: number) {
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
    posts: LampPost[] = []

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

export function footballGoals(field: CampusField, elevation: Elevation) {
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

function laneMarkings(paint: Part, basin: Basin, height: number) {
  for (const [a, b] of poolLanes(basin)) {
    const near = W(...a, height),
      far = W(...b, height)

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

export function swimmingPools(field: CampusField, elevation: Elevation) {
  const { foundation, base } = makeFoundation(field, elevation)
  const water = base - poolFreeboard
  const terrace = new Part()
  const markings = new Part()
  const holes = []

  const basins = poolBasins(field)

  for (const basin of basins) {
    const { ring } = basin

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

    laneMarkings(markings, basin, water + 0.015)
  }

  flatFace(terrace, [...field.rings, ...holes], base, 'deck')

  const group = terrace.build('swimming-pools')

  group.add(foundation, markings.build('pool-lane-markings'))
  poolEquipment(group, field, basins, base, water)

  return { group, base }
}
