import type { Object3D } from 'three'
import { Box3, Group, Scene, Vector3 } from 'three'
import { occupies } from '../kernel/clearance'
import type { Coordinate } from '../kernel/geo-types'
import { bounds } from '../kernel/model'
import type { CampusField, CampusModel } from '../kernel/model-types'
import type { CampusActor } from '../sim/traffic/actor-types'
import { pedestrianApproaches } from '../sim/traffic/outdoor-walk'
import { makeBuilding } from '../world/buildings/architecture'
import { facadeLights, lightPools } from '../world/campus-lighting'
import {
  footballGoals,
  streetLights,
  swimmingPools,
} from '../world/campus-scenery'
import { chongwenGate } from '../world/landmarks/chongwen-gate'
import { libraryGarden } from '../world/landmarks/library-garden'
import { squareLights } from '../world/landmarks/plaza-terrace'
import { squareFurniture } from '../world/landmarks/spring-square'
import { isSpringSquare } from '../world/landmarks/spring-square-layout'
import { tengfeiGate } from '../world/landmarks/tengfei-gate'
import { courtFloodlights } from '../world/sports/court-floodlights'
import { spectatorStand } from '../world/sports/spectator-stand'
import { outdoorBasketball } from '../world/sports/sports-hall'
import { outdoorTennis } from '../world/sports/tennis-court'
import { forest, groundDepth } from './scene-ground'
import type {
  Boundary,
  BuildingItem,
  MobileItem,
  PickingOwners,
  Projection,
  SiteItem,
} from './scene-types'

export function sceneSites(
  scene: Scene,
  model: CampusModel,
  cover: readonly string[],
  actors: CampusActor[],
  project: Projection['project'],
  boundary: Boundary,
  pickables: PickingOwners,
) {
  const ground = groundDepth(model)

  const visits = new Map(
    actors.flatMap((a) =>
      a.visit ? [[a.visit.place.id, a.visit] as const] : [],
    ),
  )

  const approaches = pedestrianApproaches(actors)
  const trees = forest(model, cover, approaches)
  const lamps = streetLights(model, approaches)
  const pools = lightPools(lamps.posts, model.elevation, boundary)

  const garden =
    model.courtyard && libraryGarden(model.courtyard, model.elevation, boundary)

  const fixedRoots: Object3D[] = [ground, ...trees, lamps.group, pools]

  if (garden) fixedRoots.push(garden.group)

  const buildings: BuildingItem[] = model.buildings.map((place) => {
    const o = makeBuilding(place, model.elevation, visits.get(place.id))

    const box = bounds(
      place.rings[0].flatMap((p) => [
        project(p, o.top),
        project(p, model.elevation(...p)),
      ]),
    )

    return { ...o, box, anchor: project(place.center, o.top) }
  })

  const places: SiteItem[] = [...buildings]
  const windows = buildings.map(facadeLights)
  const facadeDetails: Object3D[] = []

  for (const { shell } of buildings) {
    shell.traverse((node) => {
      if (
        (node.parent?.name === 'shell' && node.userData.line === 'detail') ||
        node.userData.textSize < 3
      )
        facadeDetails.push(node)
    })
  }

  for (const place of model.monuments) {
    const gate = place.id === 'chongwen-gate' ? chongwenGate : tengfeiGate

    places.push(gate(place, model.elevation, project))
  }

  const ambientPools = [pools]

  if (garden) ambientPools.push(garden.light)

  const courtLights: {
    place: CampusField
    update: ReturnType<typeof courtFloodlights>['update']
    players: MobileItem[]
  }[] = []

  const outdoor: SiteItem[] = []
  const squares = (model.plazas ?? []).filter(isSpringSquare)

  for (const { place, field } of [
    ...model.fields.map((place) => ({ place, field: true as const })),
    ...squares.map((place) => ({ place, field: false as const })),
  ]) {
    if (field && place.basins) {
      const { group, base } = swimmingPools(place, model.elevation)

      outdoor.push({
        group,
        place,
        base,
        top: base,
        footHeight: base,
        anchor: project(place.center, base),
        box: bounds(place.rings[0].map((p) => project(p, base))),
      })
      continue
    }

    const group = !field ? squareFurniture(place, model.elevation) : new Group()

    if (!field) {
      const { fixtures, light } = squareLights(place, model.elevation, boundary)

      group.add(fixtures, light)
      ambientPools.push(light)
    }
    if (field && place.use === 'tennis')
      group.add(outdoorTennis(place, model.elevation))
    if (field && place.courts)
      group.add(outdoorBasketball(place, model.elevation))
    if (field && (place.courtsIllustrated || place.floodlit)) {
      const lights = courtFloodlights(place, model.elevation, boundary)

      group.add(lights.group)
      courtLights.push({ place, update: lights.update, players: [] })
    }
    if (field && place.use?.includes('soccer'))
      group.add(
        spectatorStand(place, model.elevation),
        footballGoals(place, model.elevation),
      )

    const worldBounds = new Box3().setFromObject(group)
    const corner = new Vector3()

    for (const [x, z] of place.rings[0])
      worldBounds.expandByPoint(corner.set(x, model.elevation(x, z), z))

    outdoor.push({
      place,
      group,
      worldBounds,
      anchor: project(place.center, model.elevation(...place.center)),
      box: bounds(place.rings[0].map((p) => project(p, model.elevation(...p)))),
    })
  }

  places.push(...outdoor)
  // The field marking follows the terrain. A polygon spanning its corners can
  // float metres above a lower court and intercept a click on a visible player.
  pickables.set(ground, {
    resolve({ x, z }) {
      const point: Coordinate = [x, z]

      return (
        outdoor.find(
          ({ place }) => 'rings' in place && occupies(point, place),
        ) ?? null
      )
    },
  })

  for (const place of places) {
    fixedRoots.push(place.group)
    pickables.set(place.group, place)
  }

  scene.add(...fixedRoots)

  const destinations = new Map(
    buildings.filter((b) => b.entrance).map((b) => [b.place.id, b]),
  )

  return {
    places,
    fixedRoots,
    ground,
    windows,
    facadeDetails,
    ambientPools,
    courtLights,
    destinations,
  }
}
