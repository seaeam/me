import type { CampusCanvas } from './drawing-canvas'
import { platform } from '@/pages/post/components/factory-yard/platform'
import { setSignLocale } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { topCenter } from '@/pages/post/components/factory-yard/vendor/yard/kernel/selection'
import {
  applyTheme,
  shade,
} from '@/pages/post/components/factory-yard/vendor/yard/theme'
import { buildRain } from '@/pages/post/components/factory-yard/vendor/yard/world/weatherfx'
import {
  Box3,
  Frustum,
  Group,
  Matrix4,
  Raycaster,
  Scene,
  Sphere,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { exteriorOnly } from '../data/venues'
import type { CampusModel } from '../kernel/model-types'
import { plateBoundary } from '../kernel/plate-boundary'
import { actorDetailZoom } from '../models/actor-model'
import { vehicleLights } from '../models/vehicle-lights'
import type { CampusActor } from '../sim/traffic/actor-types'
import { displayFloor } from '../world/buildings/architecture'
import { actorFade } from './actor-fade'
import { crowdPickLayer } from './crowd-batches'
import { overviewActors } from './overview-actors'
import { overviewScenery } from './overview-scenery'
import { visibleHit } from './picking'
import { sceneInteriors } from './scene-interiors'
import {
  allLines,
  bumperReach,
  clipSceneMaterial,
  disposeSceneAssets,
  lineMaterial,
} from './scene-materials'
import { sceneMobiles } from './scene-mobiles'
import { animateActor, sceneMovement } from './scene-movement'
import { sceneSites } from './scene-sites'
import { sceneTransforms } from './scene-transforms'
import type {
  PickingOwners,
  Projection,
  SceneDay,
  SceneRoute,
  WorldItem,
} from './scene-types'
import { isBuilding, isMobile } from './scene-types'
import { selectedRoute } from './selected-route'
import { selectionOutline, setOutline } from './selection-outline'
import { shuttleRouteLayer } from './shuttle-route-layer'

export function createWorld(
  canvas: CampusCanvas,
  model: CampusModel,
  cover: readonly string[],
  actors: CampusActor[],
  projection: Projection,
) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })

  renderer.setClearColor(0, 0)

  const scene = new Scene()
  const { camera, project } = projection

  const pickables: PickingOwners = new Map()

  const boundary = plateBoundary(model.boundary)
  const roadLights = vehicleLights(boundary)
  const fading = actorFade()
  const rain = buildRain()

  for (const streaks of rain.group.children)
    clipSceneMaterial(streaks, boundary)

  scene.add(rain.group)

  const rainTarget = new Vector3()
  let rainTime = 0

  const {
    places,
    fixedRoots,
    windows,
    facadeDetails,
    ambientPools,
    courtLights,
    destinations,
  } = sceneSites(scene, model, cover, actors, project, boundary, pickables)

  const { items, crowd, shuttles, byId } = sceneMobiles(
    scene,
    actors,
    boundary,
    roadLights,
    destinations,
    pickables,
  )

  for (const lights of courtLights)
    lights.players = items.filter(
      (o) => o.place.sport?.field === lights.place && o.place.kind === 'player',
    )

  let fineFacades: boolean | undefined,
    lightingTick = -1

  const frustum = new Frustum(),
    matrix = new Matrix4(),
    actorBounds = new Sphere()

  const ray = new Raycaster(),
    ndc = new Vector2()

  ray.layers.enable(crowdPickLayer)

  let selected: WorldItem | null = null,
    route: ReturnType<typeof selectedRoute> | null = null

  const routeGroup = new Group()

  const reticle = selectionOutline(model.elevation)
  const shuttleMap = shuttleRouteLayer(model.elevation, model.buildings)

  scene.add(routeGroup, reticle.line, shuttleMap.line)

  const distantActors = overviewActors(scene, items)
  const frameTransforms = sceneTransforms(scene, fixedRoots)
  const overview = overviewScenery(scene, frameTransforms.groups, facadeDetails)

  let viewportWidth = Math.max(1, canvas.width),
    viewportHeight = Math.max(1, canvas.height)

  const interiors = sceneInteriors(project, pickables)
  const { interiorStrokes } = interiors

  function openFor(o: WorldItem | null) {
    const approach =
      o?.destination &&
      o.pose &&
      !o.pose.hidden &&
      ((!o.pose.returning && !o.pose.waiting) || (o.pose.ramp ?? 0) > 0)

    const entrance = destinations.get(o?.pose?.entrance ?? '')

    const building = isBuilding(o)
      ? o
      : (o?.building ?? entrance ?? (approach ? o.destination : null))

    interiors.showBuilding(
      exteriorOnly(building?.place) ? null : (building ?? null),
    )
    if (o?.destination && building?.section && building.section.shown !== 1)
      displayFloor(building, 1)
    if (o?.climbing && building && o.floor) displayFloor(building, o.floor)
  }

  function setSelected(o: WorldItem | null) {
    if (selected === o) return

    openFor(o)

    setOutline(selected, pickables, false)
    selected = o
    reticle.line.material = o?.clipMaterial
      ? boundary.material(lineMaterial('live'))
      : lineMaterial('live')
    if (isMobile(o)) o.bodyDetail.load()

    setOutline(o, pickables, true)
    if (!o) {
      reticle.update(null)
      syncRoute()
    }
  }

  let currentPath: SceneRoute | null | undefined,
    routeOwner: WorldItem | null | undefined,
    routeFloorHeight: number | undefined

  const bumper = new Vector3()

  function syncRoute() {
    const p = selected?.pose
    const leg = p && 'route' in p ? p.route : selected?.place.path

    // Service legs change at each stop, but the guide follows the same road
    // from the bumper to the exit. An explicit empty leg ends the trace.
    const next: SceneRoute | null | undefined =
      leg && p?.road && selected?.halfAxle ? p.road : leg

    const heightAt = next?.heightAt
    const surfaceHeight = p?.surfaceHeight

    const floorHeight =
      heightAt && selected?.layer && selected.building
        ? selected.building.base + selected.layer.position.y
        : undefined

    // A followed person can repeat the same flight on a different floor.
    if (
      next === currentPath &&
      routeOwner === selected &&
      floorHeight === routeFloorHeight
    )
      return

    routeFloorHeight = floorHeight
    routeOwner = selected
    currentPath = next
    if (route) {
      routeGroup.remove(route.line)
      route.dispose()
      route = null
    }

    if (!next || !selected) return

    route = selectedRoute(
      next,
      floorHeight !== undefined && heightAt
        ? (_x, _y, along = 0) => floorHeight + heightAt.call(next, along)
        : surfaceHeight != null
          ? () => surfaceHeight
          : (selected.destination?.routeHeight ?? model.elevation),
      selected.place.kind ?? '',
      selected.group.scale.x,
      model.boundary,
      (p) => project([p.x, p.z], p.y),
    )
    routeGroup.add(route.line)
  }

  const { update, advanceTraffic } = sceneMovement(
    project,
    model,
    boundary,
    actors,
    items,
    shuttles,
    destinations,
    () => selected,
    openFor,
  )

  function anchorAtTop(item: WorldItem, bounds: Box3) {
    const point = topCenter(bounds)

    item.anchor = project([point.x, point.z], point.y)

    return point
  }

  function render(
    day: SceneDay,
    hovered: WorldItem | null,
    weather = day.weather(),
    target?: Vector3,
  ) {
    if (target) {
      // The orbit target can be on the camera plane far above or below campus.
      // Intersect the centre sightline with the hillside before placing the rain.
      rainTarget.copy(target)
      for (let i = 0; i < 4 && weather.rain > 0.02; i++) {
        const rise = model.elevation(rainTarget.x, rainTarget.z) - rainTarget.y

        rainTarget.addScaledVector(
          projection.direction,
          rise / projection.direction.y,
        )
      }

      const extent = (camera.right - camera.left) / camera.zoom

      rain.update(
        Math.max(0, day.elapsed - rainTime),
        rainTarget,
        extent,
        weather.rain,
      )
      rain.group.position.y = rainTarget.y
      rainTime = day.elapsed
    }

    // Yard uses 1.5 screen pixels per metre as its far-detail threshold.
    const showDetails = camera.zoom >= 1.5

    if (fineFacades !== showDetails) {
      fineFacades = showDetails
      for (const node of facadeDetails) node.visible = showDetails
    }

    const hour = day.hour()
    const dusk = day.darkness()

    const tick = Math.floor(day.civilHours() * 12)

    if (tick !== lightingTick) {
      lightingTick = tick
      for (const light of windows) light(day.civilHours(), day.nightIndex())
    }

    interiors.building?.section?.lightTables?.(day.civilHours(), dusk)
    interiors.building?.section?.lightBedrooms?.(dusk)
    for (const pool of ambientPools) pool.userData.setDusk(dusk)

    for (const lights of courtLights) lights.update(hour, dusk, lights.players)

    shade(weather.shade, false)
    if (interiors.building)
      for (const [key, material] of interiorStrokes) {
        material.color
          .copy(lineMaterial(key).color)
          .lerp(lineMaterial('live').color, key === 'detail' ? 0.16 : 0.27)
        material.resolution.copy(lineMaterial(key).resolution)
      }

    roadLights.shade(weather.shade)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    )
    for (const o of items) {
      if (!o.pose) continue

      const p = o.pose

      actorBounds.set(o.group.position, o.viewRadius)

      const near = frustum.intersectsSphere(actorBounds)

      const full =
        camera.zoom >= actorDetailZoom(o.place.kind) ||
        (p.bend ?? 0) > 0 ||
        p.seated ||
        selected === o ||
        !o.lite

      o.group.visible = !p.hidden && near
      o.bodyDetail.show(full && o.group.visible)
      if (o.lite) o.lite.visible = !full
      if (o.group.visible && !full && o.pedalLite) o.pedalLite(o.phase)
      if (o.group.visible && !full && o.swimLite)
        o.swimLite(o.phase, p.speed > 0.05, false, false, false, 0, p.detail)
      if (
        o.group.visible &&
        full &&
        o !== selected &&
        o !== hovered &&
        !p.carryBall
      )
        animateActor(o, weather.rain)
      if (o.group.visible && p.opacity != null && p.opacity < 1)
        fading.apply(o.group, p.opacity)
    }

    crowd.update()

    const cut = interiors.building?.section?.cut

    const pixel =
      Math.max(
        (camera.right - camera.left) / viewportWidth,
        (camera.top - camera.bottom) / viewportHeight,
      ) / camera.zoom

    overview(
      camera.zoom < 0.8,
      interiors.building?.group ?? selected?.group,
      lightingTick,
    )

    const wholeCampus = camera.zoom < 0.35

    distantActors.hideBatchedWalkers(wholeCampus)
    try {
      frameTransforms.update(cut)
      distantActors.update(wholeCampus, selected)
      frameTransforms.cull(frustum, 2 * pixel, cut?.parent)
      renderer.render(scene, camera)
    } catch (error) {
      // Safari can lose the context mid-draw, before Three receives the event.
      if (!renderer.getContext().isContextLost()) throw error
    } finally {
      distantActors.restoreWalkers()
      frameTransforms.restore()
      fading.restore()
    }
  }

  // Measure moving models before framing them. Visibility is decided later
  // using the final camera, so a followed vehicle can enter the viewport.
  function prepare(day: SceneDay, hovered: WorldItem | null) {
    const { rain } = day.weather()

    for (const o of items) {
      if (
        o.pose &&
        !o.pose.hidden &&
        (o === selected || o === hovered || o.pose.carryBall)
      )
        animateActor(o, rain)
    }

    interiors.prepareGuests(day, selected)
    for (const o of items) {
      if (o.pose?.activity !== 'carryingBall' || o.pose.hidden) continue

      const holder = byId.get(o.pose.carrier ?? '')
      const hand = holder?.full.getObjectByName('armL')

      if (hand) hand.localToWorld(o.group.position.set(0.045, -0.63, 0.09))
    }

    syncRoute()

    const reach = selected && bumperReach(selected.place.kind)

    const front =
      reach && selected
        ? selected.group.localToWorld(bumper.set(reach, 0, 0))
        : undefined

    const stop = route?.update(selected?.pose, day.elapsed, front, day.paused)

    const bounds = reticle.update(selected)

    if (bounds && selected) {
      const top = anchorAtTop(selected, bounds)

      if (selected.place.mobile)
        selected.focus = project(
          [top.x, top.z],
          (bounds.min.y + bounds.max.y) / 2,
        )
    }

    if (hovered && hovered !== selected)
      anchorAtTop(hovered, reticle.boundsOf(hovered))

    return stop ?? null
  }

  function hit(px: number, py: number, width: number, height: number) {
    distantActors.refreshPicks()
    ray.setFromCamera(
      ndc.set((2 * px) / width - 1, 1 - (2 * py) / height),
      camera,
    )

    const roots = frameTransforms.pickRoots(ray.ray, interiors.building?.group)

    return visibleHit(ray, roots, pickables, boundary.inside)
  }

  return {
    places,
    items,
    update,
    advanceTraffic,
    prepare,
    render,
    setSignLocale,
    indoorActor: interiors.indoorActor,
    hit,
    setSelected,
    showShuttleRoute: shuttleMap.show,
    theme(colors: Record<string, string>) {
      platform.colors = colors
      applyTheme()
    },
    resize(w: number, h: number, dpr: number) {
      viewportWidth = Math.max(1, w)
      viewportHeight = Math.max(1, h)
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      for (const line of allLines()) line.resolution.set(w, h)
    },
    dispose() {
      const materials = disposeSceneAssets(scene)

      distantActors.dispose()
      crowd.dispose()
      fading.dispose()
      boundary.dispose(materials)
      renderer.dispose()
    },
  }
}
