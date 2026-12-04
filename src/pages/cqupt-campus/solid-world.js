import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Scene,
  ShapeUtils,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import {
  Part,
  setSignLocale,
} from '../post/components/factory-yard/vendor/yard/kernel/part'
import {
  tree,
  pine,
} from '../post/components/factory-yard/vendor/yard/world/ground'
import {
  applyTheme,
  FILL,
  LINE,
  shade,
} from '../post/components/factory-yard/vendor/yard/theme'
import { platform } from '../post/components/factory-yard/platform'
import {
  HIP_H,
  lookOf,
} from '../post/components/factory-yard/vendor/yard/models/people'
import { facadeLights, lightPools } from './campus-lighting'
import { streetLights, spectatorStand } from './campus-scenery'
import { motionFrames } from './motion-frames'
import { trafficController } from './traffic-controller'
import { selectionOutline, setOutline } from './selection-outline'
import { selectedRoute } from './selected-route'
import { visibleHit } from './picking'
import {
  buildCampusActor,
  frontOffset,
  limbPose,
  placeRoadVehicle,
} from './actor-model'
import { makeBuilding, openSection, displayFloor } from './architecture'
import { grid, bounds, contains } from './model'
import { occupies } from './clearance'
import { venueActivity, venueOpen } from './venues'

function faceMesh(vertices, indices, material) {
  const geometry = new BufferGeometry()

  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()

  return new Mesh(geometry, material)
}

function groundDepth(model) {
  const { samples } = model

  const vertices = [],
    indices = [],
    cols = samples[0].length

  for (let j = 0; j < samples.length; j++)
    for (let i = 0; i < cols; i++) {
      const x = grid.x + i * grid.step,
        y = grid.y + j * grid.step

      vertices.push(x, samples[j][i] - 0.035, y)
      if (j + 1 === samples.length || i + 1 === cols) continue

      const k = j * cols + i

      if (!contains([x + grid.step / 2, y + grid.step / 2], model.boundary))
        continue

      indices.push(k, k + cols + 1, k + 1, k, k + cols, k + cols + 1)
    }

  const surface = faceMesh(
    vertices,
    indices,
    new MeshBasicMaterial({ colorWrite: false, side: DoubleSide }),
  )

  surface.renderOrder = -3

  return surface
}

function forest(model, cover) {
  const tiles = new Map(),
    obstacles = [...model.buildings, ...model.fields]

  const roads = new Path2D()

  for (const { points } of model.roads) {
    roads.moveTo(...points[0])
    for (const p of points.slice(1)) roads.lineTo(...p)
  }

  const mask = document.createElement('canvas').getContext('2d')

  mask.lineWidth = 11

  let seed = 1950

  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296

  for (let j = 0; j < cover.length; j++)
    for (let i = 0; i < cover[j].length; i++) {
      if (cover[j][i] !== 'T' || random() > 0.55) continue

      const x = grid.x + (i + random() - 0.5) * 10,
        y = grid.y + (j + random() - 0.5) * 10

      if (
        !contains([x, y], model.boundary) ||
        obstacles.some((p) => occupies([x, y], p, 1)) ||
        mask.isPointInStroke(roads, x, y)
      )
        continue

      const tile = Math.floor(x / 160) + ',' + Math.floor(y / 160)

      if (!tiles.has(tile)) tiles.set(tile, new Part())

      const draw = random() < 0.21 ? pine : tree

      draw(tiles.get(tile), x, y, 0.9 + random() * 0.9, model.elevation(x, y))
    }

  return Array.from(tiles.values(), (p) => p.build('trees'))
}

function fieldPick(place, ground) {
  const ring = place.rings[0].slice(0, -1)
  const v = ring.flatMap(([x, y]) => [x, ground(x, y) + 0.18, y])

  const idx = ShapeUtils.triangulateShape(
    ring.map(([x, y]) => new Vector2(x, y)),
    [],
  ).flat()

  const surface = faceMesh(
    v,
    idx,
    new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      side: DoubleSide,
    }),
  )

  surface.userData.campusField = true

  return surface
}

export function createWorld(canvas, model, cover, actors, projection) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })

  renderer.setClearColor(0, 0)

  const scene = new Scene()
  const { camera, project } = projection

  const pickables = new Map(),
    prototypes = new Map()

  const ground = groundDepth(model)
  const trees = forest(model, cover)

  const lamps = streetLights(model)
  const pools = lightPools(lamps.posts, model.elevation)

  scene.add(ground, ...trees, lamps.group, pools)

  const visits = new Map(
    actors.filter((a) => a.visit).map((a) => [a.visit.place.id, a.visit]),
  )

  const places = model.buildings.map((place) => {
    const o = makeBuilding(place, model.elevation, visits.get(place.id))

    const box = bounds(
      place.rings[0].flatMap((p) => [
        project(p, o.top),
        project(p, model.elevation(...p)),
      ]),
    )

    return { ...o, box, anchor: project(place.center, o.top) }
  })

  const windows = places.map(facadeLights)
  let lightingTick = -1

  for (const place of model.fields) {
    const group = fieldPick(place, model.elevation)

    if (place.use.includes('soccer'))
      group.add(spectatorStand(place, model.elevation))

    places.push({
      place,
      group,
      anchor: project(place.center, model.elevation(...place.center)),
      box: bounds(place.rings[0].map((p) => project(p, model.elevation(...p)))),
    })
  }

  for (const place of places) {
    scene.add(place.group)
    pickables.set(place.group, place)
  }

  function prototype(kind, variant, lite) {
    const key = [kind, variant, lite].join(':')

    if (!prototypes.has(key))
      prototypes.set(key, buildCampusActor(kind, variant, lite))

    return prototypes.get(key)
  }

  const destinations = new Map(
    places.filter((o) => o.visit).map((o) => [o.place.id, o]),
  )

  const trafficClock = motionFrames(trafficController(actors).at)

  const items = actors.map((place) => {
    const { kind, id } = place
    const look = kind === 'runner' || kind === 'player' ? 'racer' : 'walker'
    const { variant, scale } = lookOf(look, id)
    const vehicle = ['shuttle', 'van', 'car'].includes(kind)
    const person = !vehicle && kind !== 'ball'
    const outfit = person ? variant : kind === 'car' ? variant % 2 : 0
    const group = new Group()
    const full = prototype(kind, outfit, false).clone()

    const lite =
      person || kind === 'van' || kind === 'car'
        ? prototype(kind, outfit, true).clone()
        : null

    group.add(full)
    if (lite) group.add(lite)
    if (person) group.scale.setScalar(scale)

    scene.add(group)

    const o = {
      place,
      group,
      person,
      vehicle,
      full,
      lite,
      destination: place.visit ? destinations.get(place.visit.place.id) : null,
      pose: null,
      anchor: [0, 0],
      limbs: limbPose(full),
      phase: 0,
    }

    pickables.set(group, o)

    return o
  })

  const byId = new Map(items.map((o) => [o.place.id, o]))

  let openBuilding = null,
    stairGuest = null,
    guests = []

  const frustum = new Frustum(),
    matrix = new Matrix4(),
    centre = new Vector3()

  const ray = new Raycaster(),
    ndc = new Vector2()

  let selected = null,
    route = null,
    nextStop = null

  const routeGroup = new Group()

  const reticle = selectionOutline(model.elevation)

  scene.add(routeGroup, reticle.line)

  function showBuilding(nextBuilding) {
    if (openBuilding === nextBuilding) return
    if (openBuilding) openSection(openBuilding, false)

    openBuilding = nextBuilding
    guests = []
    stairGuest = null
    if (nextBuilding) {
      openSection(nextBuilding, true)

      const { section, place, base } = nextBuilding

      section.anchor = project(section.center, base + 1)
      guests = section.visitors.map(
        ({ group, seat, animate, layer, floor }, i) => {
          if (pickables.has(group)) return pickables.get(group)

          const person = {
            place: {
              name: '访客 ' + (i + 1),
              english: 'Visitor ' + (i + 1),
              kind: 'guest',
              mobile: true,
              id: place.id + '-guest-' + i,
            },
            building: nextBuilding,
            group,
            seat,
            layer,
            floor,
            animate,
            anchor: project(seat, base + 1.5),
            pose: { activity: 'enter', speed: 0, venue: place.name },
          }

          pickables.set(group, person)

          return person
        },
      )
      if (section.climber) {
        const { group, animate } = section.climber

        stairGuest = pickables.get(group) ?? {
          place: {
            name: '楼梯上的访客',
            english: 'Visitor on the stairs',
            kind: 'guest',
            mobile: true,
            id: place.id + '-stairs',
          },
          building: nextBuilding,
          group,
          animate,
          climbing: true,
          floor: 1,
          anchor: section.anchor,
          pose: { activity: 'ascending', speed: 0.88, venue: place.name },
        }
        pickables.set(group, stairGuest)
      }
    }
  }

  function openFor(o) {
    const approach =
      o?.destination &&
      o.pose &&
      !o.pose.hidden &&
      ((!o.pose.returning && !o.pose.waiting) || o.pose.ramp > 0)

    const building = o?.shell
      ? o
      : (o?.building ?? (approach ? o.destination : null))

    showBuilding(building)
    if (o?.destination && building && building.section.shown !== 1)
      displayFloor(building, 1)
    if (o?.climbing) displayFloor(building, o.floor)
  }

  function setSelected(o) {
    if (selected === o) return

    openFor(o)
    setOutline(selected, pickables, false)
    selected = o
    setOutline(o, pickables, true)
  }

  let currentPath, routeOwner
  const bumper = new Vector3()

  function syncRoute() {
    const p = selected?.pose
    const next = p && 'route' in p ? p.route : selected?.place.path

    // A person can change journeys without changing identity or losing follow.
    if (next === currentPath && routeOwner === selected) return

    routeOwner = selected
    currentPath = next
    if (route) {
      routeGroup.remove(route.line)
      route.dispose()
      route = null
    }

    nextStop = null
    if (!next) return

    route = selectedRoute(
      next,
      selected.destination?.walkHeight ?? model.elevation,
      selected.place.kind,
      selected.destination?.place,
      selected.group.scale.x,
    )
    routeGroup.add(route.line)
  }

  let lastTime = 0

  function update(time, hour) {
    const dt = Math.max(0, time - lastTime)

    lastTime = time

    const positions = trafficClock.at(time, hour)

    for (const [i, o] of items.entries()) {
      const pose = positions[i]
      const { x, y, h } = pose

      const base = o.destination
        ? o.destination.walkHeight(x, y, pose.distance)
        : model.elevation(x, y) + (pose.altitude ?? 0)

      const indoors = pose.indoor ? o.destination : null

      if ((o.building ?? null) !== indoors) {
        o.building = indoors
        o.floor = indoors ? 1 : undefined
      }

      o.pose = pose
      if (selected === o && o.destination) openFor(o)
      if (o.person && !pose.seated && pose.speed > 0.05)
        o.phase += dt * pose.speed * 4.5
      if (o.vehicle)
        placeRoadVehicle(
          o.group,
          pose,
          model.elevation,
          o.place.kind === 'shuttle'
            ? 3.7
            : o.place.kind === 'van'
              ? 1.7
              : 1.35,
          o.place.kind === 'shuttle' ? 1.2 : 0.9,
        )
      else {
        const seated = pose.seated ? 0.45 - (HIP_H - 0.07) * o.group.scale.y : 0

        o.group.position.set(x, base + seated, y)
        o.group.rotation.y = -h
      }

      o.anchor = project(
        [x, y],
        o.group.position.y +
          (o.place.kind === 'ball'
            ? 0.13
            : o.place.kind === 'shuttle'
              ? 3.5
              : 1.74),
      )
    }
  }

  function render(day) {
    const hour = day.hour(),
      weather = day.weather()

    const dusk =
      hour < 5
        ? 1
        : hour < 7
          ? (7 - hour) / 2
          : hour < 18.5
            ? 0
            : Math.min(1, (hour - 18.5) / 2)

    const tick = Math.floor(hour * 12) + 288 * Math.floor(day.elapsed / 360)

    if (tick !== lightingTick) {
      lightingTick = tick
      for (const light of windows) light(hour, Math.floor(day.elapsed / 360))
    }

    pools.userData.setDusk(dusk)
    shade(Math.max(dusk, weather.rain * 0.32 + weather.fog * 0.15))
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
      const near = frustum.containsPoint(centre.copy(o.group.position))

      const full =
        camera.zoom >= (o.person ? 4.2 : 1.5) || selected === o || !o.lite

      o.group.visible =
        !p.hidden && near && (!o.person || camera.zoom >= 1.5 || selected === o)
      o.full.visible = full
      if (o.lite) o.lite.visible = !full
      if (o.group.visible && (full || p.carryBall))
        o.limbs(
          o.phase,
          p.speed > 0.05,
          o.place.kind === 'cycle' || p.seated,
          !p.indoor && weather.rain > 0.3,
          p.carryBall,
        )
    }

    for (const [i, guest] of guests.entries()) {
      const state = venueActivity(openBuilding.place, day.elapsed + i * 2, hour)
      const { group, seat, layer } = guest

      if (!layer.visible) continue

      const moving =
        state.action === 'enter' ||
        state.action === 'leave' ||
        state.action === 'break'

      const offset =
        state.action === 'enter'
          ? 1 - state.phase / 0.18
          : state.action === 'break'
            ? 0.5 - 0.5 * Math.cos(state.phase * 2 * Math.PI)
            : state.action === 'leave'
              ? (state.phase - 0.8) / 0.2
              : 0

      // A short aisle behind each chair leaves the tabletop on the opposite side.
      const x = seat[0] - Math.cos(seat[2]) * offset * 0.68,
        y = seat[1] - Math.sin(seat[2]) * offset * 0.68

      group.position.set(
        x,
        openBuilding.base + (seat[3] ?? 0) + (moving ? 0 : -0.39),
        y,
      )
      group.visible = state.open
      guest.animate(day.elapsed * 5, moving, !moving, false)
      guest.pose.activity = state.action
      guest.pose.speed = moving ? 0.2 : 0
      guest.anchor = project([x, y], group.position.y + layer.position.y + 1.74)
    }

    if (stairGuest) {
      const { section, base } = openBuilding
      const { group } = stairGuest
      const p = section.climber.pose(day.elapsed)
      const open = venueOpen(hour, openBuilding.place)
      const movingFloor = section.floors[p.floor - 1]

      if (
        selected === stairGuest &&
        section.shown > 0 &&
        section.shown !== p.floor
      )
        displayFloor(openBuilding, p.floor)

      const foot =
        base + p.z + movingFloor.position.y - (p.floor - 1) * section.storey

      group.position.set(p.x, foot, p.y)
      group.rotation.y = -p.h
      group.visible = open && movingFloor.visible
      stairGuest.floor = p.floor
      stairGuest.footHeight = foot
      stairGuest.pose.activity = open ? p.activity : 'closed'
      stairGuest.pose.speed = open ? p.speed : 0
      stairGuest.animate(day.elapsed * p.speed * 4.5, open, false, false)
      stairGuest.anchor = project([p.x, p.y], foot + 1.74)
    }

    for (const o of items) {
      if (o.pose.activity !== 'carryingBall' || !o.group.visible) continue

      const holder = byId.get(o.pose.carrier)
      const hand = holder?.full.getObjectByName('armL')

      if (hand) hand.localToWorld(o.group.position.set(0.045, -0.63, 0.09))
    }

    syncRoute()

    const reach = frontOffset[selected?.place.kind]
    const front = reach && selected.group.localToWorld(bumper.set(reach, 0, 0))
    const stop = route?.update(selected?.pose, day.elapsed, front)

    nextStop = stop
      ? project(
          stop,
          (selected.destination?.base ?? model.elevation(...stop)) + 0.24,
        )
      : null

    const bounds = reticle.update(selected)

    if (bounds && selected.place.mobile) {
      const centre = [
        (bounds.min.x + bounds.max.x) / 2,
        (bounds.min.z + bounds.max.z) / 2,
      ]

      selected.focus = project(centre, (bounds.min.y + bounds.max.y) / 2)
      selected.anchor = project(centre, bounds.max.y)
    }

    renderer.render(scene, camera)

    return nextStop
  }

  function hit(px, py, width, height) {
    ray.setFromCamera(
      ndc.set((2 * px) / width - 1, 1 - (2 * py) / height),
      camera,
    )

    return visibleHit(ray, scene.children, pickables)
  }

  return {
    places,
    items,
    update,
    render,
    setSignLocale,
    hit,
    setSelected,
    theme(colors) {
      platform.colors = colors
      applyTheme()
    },
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      for (const line of Object.values(LINE)) line.resolution.set(w, h)
    },
    dispose() {
      const geometries = new Set(),
        materials = new Set()

      scene.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry)
        if (o.material) materials.add(o.material)
      })
      geometries.forEach((g) => g.dispose())

      const shared = new Set([...Object.values(FILL), ...Object.values(LINE)])

      for (const m of materials)
        if (!shared.has(m)) {
          m.map?.dispose()
          m.dispose()
        }

      renderer.dispose()
    },
  }
}
