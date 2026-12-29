// @vitest-environment jsdom
import { loadCampusModel } from './read-campus-geometry'
import type { TrafficPath } from '@/components/cqupt-campus/sim/traffic/traffic-types'
import { trafficApproaches } from '@/components/cqupt-campus/sim/traffic/outdoor-walk'
import { expect, it } from 'vitest'
import { configure } from '@/pages/post/components/factory-yard/platform'
import { makeTraffic } from '@/components/cqupt-campus/sim/simulation'
import { nearbyFootprints } from '@/components/cqupt-campus/kernel/footprint'

configure({ colors: {}, locale: 'zh', present() {} })

const { streetLights } =
  await import('@/components/cqupt-campus/world/campus-scenery')

it('灯杆为校内人行、进楼转弯、骑行和机动车路线留出净距', () => {
  const model = loadCampusModel()

  const actors = makeTraffic(model)
  const { posts } = streetLights(model, trafficApproaches(actors))
  const routes = new Map<TrafficPath, number>()

  function checkRoute(path: TrafficPath | null | undefined, clearance: number) {
    if (path) routes.set(path, Math.max(clearance, routes.get(path) ?? 0))
  }

  for (const actor of actors) {
    const motor = ['car', 'shuttle', 'van'].includes(actor.kind)

    checkRoute(actor.path, motor ? 1.4 : 0.5)

    const trip = actor.shuttleTrip

    if (!trip) continue

    checkRoute(trip.road, 1.4)
    for (const leg of [
      trip.approach,
      trip.origin?.route,
      trip.destination?.route,
      trip.exitWalk,
    ])
      checkRoute(leg, 0.5)
  }

  const nearbyPosts = nearbyFootprints(
    posts.map(([x, y]) => ({
      x,
      y,
      box: { minX: x, maxX: x, minY: y, maxY: y },
    })),
    Math.max(...routes.values()),
  )

  for (const [path, clearance] of routes) {
    let nearest = Infinity

    for (let at = 0; at < path.length; at += 0.4) {
      const p = path.at(at)

      for (const { x, y } of nearbyPosts(p.x, p.y)) {
        const dx = x - p.x
        const dy = y - p.y

        if (Math.abs(dx) <= clearance && Math.abs(dy) <= clearance)
          nearest = Math.min(nearest, Math.hypot(dx, dy))
      }
    }

    expect(
      nearest,
      actors.find((actor) => actor.path === path)?.id ?? 'shuttle walk',
    ).toBeGreaterThan(clearance)
  }
})
