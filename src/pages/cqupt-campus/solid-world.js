import {
  Box3,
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
  Sphere,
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
import { buildRain } from '../post/components/factory-yard/vendor/yard/world/weatherfx'
import { platform } from '../post/components/factory-yard/platform'
import { lookOf } from '../post/components/factory-yard/vendor/yard/models/people'
import { facadeLights, lightPools } from './campus-lighting'
import { courtFloodlights } from './court-floodlights'
import { libraryGarden } from './library-garden'
import { squareFurniture } from './spring-square'
import { squareLights } from './plaza-terrace'
import { streetLights, footballGoals, swimmingPools } from './campus-scenery'
import { spectatorStand } from './spectator-stand'
import { tengfeiGate } from './tengfei-gate'
import { chongwenGate } from './chongwen-gate'
import { crankAdvance } from './bicycle'
import { actorFade } from './actor-fade'
import { motionFrames } from './motion-frames'
import { trafficController } from './traffic-controller'
import { selectionOutline, setOutline } from './selection-outline'
import { pedestrianApproaches } from './outdoor-walk'
import { selectedRoute } from './selected-route'
import { tennisTrail } from './field-equipment'
import { outdoorTennis } from './tennis-court'
import { outdoorBasketball } from './sports-hall'
import { setShuttleDoors } from './shuttle-body'
import { vehicleLights } from './vehicle-lights'
import { shuttleRouteLayer } from './shuttle-route-layer'
import { doorOpening } from './shuttle-stop'
import { topCenter } from '../post/components/factory-yard/vendor/yard/kernel/selection'
import { plateBoundary } from './plate-boundary'
import { visibleHit } from './picking'
import {
  buildCampusActor,
  actorDetailZoom,
  frontOffset,
  halfAxleByKind,
  limbPose,
  placeRoadVehicle,
} from './actor-model'
import { makeBuilding, openSection, displayFloor } from './architecture'
import { bounds, contains } from './model'
import { grid } from './terrain'
import { occupies } from './clearance'
import { segmentDistance } from './footprint'
import { halfDoor } from './visit-room'
import { occupantTime } from './occupant-choices'
import { positionOccupant } from './indoor-occupants'
import { sittingDrop } from './chair-motion'
import { dailySample } from './daily-variation'
import { exteriorOnly, venueKind, venueOpen } from './venues'

const breakGestures = {
  checkingPhone: 'checkingShuttle',
  waterBreak: 'drinkingWater',
}

function faceMesh(vertices, indices, material) {
  const geometry = new BufferGeometry()

  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()

  return new Mesh(geometry, material)
}

function groundDepth(model) {
  const vertices = [],
    indices = []

  for (const cell of model.terrainCells()) {
    const [a, , c] = cell

    if (!contains([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], model.boundary))
      continue

    const k = vertices.length / 3

    for (const [x, y, h] of cell) vertices.push(x, h - 0.035, y)

    indices.push(k, k + 2, k + 1, k, k + 3, k + 2)
  }

  const surface = faceMesh(
    vertices,
    indices,
    new MeshBasicMaterial({ colorWrite: false, side: DoubleSide }),
  )

  surface.renderOrder = -3

  return surface
}

function forest(model, cover, visits) {
  const approaches = []

  for (const { approach } of visits)
    for (let i = 1; i < approach.length; i++)
      approaches.push([approach[i - 1], approach[i]])

  const tiles = new Map(),
    obstacles = [...model.buildings, ...model.fields, ...(model.plazas ?? [])]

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

      const draw = random() < 0.21 ? pine : tree
      const scale = 0.9 + random() * 0.9

      // Allow for the square trunk and the short fillet where the path turns.
      const trunk = Math.SQRT2 * scale * (draw === pine ? 0.15 : 0.22)

      if (
        approaches.some(
          ([a, b]) => segmentDistance(x, y, a, b) <= halfDoor + trunk + 0.15,
        )
      )
        continue

      const tile = Math.floor(x / 160) + ',' + Math.floor(y / 160)

      if (!tiles.has(tile)) tiles.set(tile, new Part())

      draw(tiles.get(tile), x, y, scale, model.elevation(x, y))
    }

  return Array.from(tiles.values(), (p) => p.build('trees'))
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
  const boundary = plateBoundary(model.boundary)
  const roadLights = vehicleLights(boundary)
  const fading = actorFade()
  const rain = buildRain()

  for (const streaks of rain.group.children)
    streaks.material = boundary.material(streaks.material)

  scene.add(rain.group)

  const rainTarget = new Vector3()
  let rainTime = 0

  const visits = new Map(
    actors.filter((a) => a.visit).map((a) => [a.visit.place.id, a.visit]),
  )

  const approaches = pedestrianApproaches(actors)
  const trees = forest(model, cover, approaches)
  const lamps = streetLights(model, approaches)
  const pools = lightPools(lamps.posts, model.elevation, boundary)

  const garden =
    model.courtyard && libraryGarden(model.courtyard, model.elevation, boundary)

  scene.add(ground, ...trees, lamps.group, pools)
  if (garden) scene.add(garden.group)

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
  const facadeDetails = []

  for (const { shell } of places) {
    shell.traverse((node) => {
      if (
        (node.parent?.name === 'shell' && node.userData.line === 'detail') ||
        node.userData.textSize < 3
      )
        facadeDetails.push(node)
    })
  }

  let fineFacades
  let lightingTick = -1

  for (const place of model.monuments) {
    const gate = place.id === 'chongwen-gate' ? chongwenGate : tengfeiGate

    places.push(gate(place, model.elevation, project))
  }

  const ambientPools = [pools]

  if (garden) ambientPools.push(garden.light)

  const courtLights = []
  const outdoor = []
  const squares = (model.plazas ?? []).filter((p) => p.terraceCenter)

  for (const place of [...model.fields, ...squares]) {
    if (place.basins) {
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

    const group = place.terraceCenter
      ? squareFurniture(place, model.elevation)
      : new Group()

    if (place.terraceCenter) {
      const { fixtures, light } = squareLights(place, model.elevation, boundary)

      group.add(fixtures, light)
      ambientPools.push(light)
    }
    if (place.use === 'tennis') group.add(outdoorTennis(place, model.elevation))
    if (place.courts) group.add(outdoorBasketball(place, model.elevation))
    if (place.floodlit || place.courtsIllustrated) {
      const lights = courtFloodlights(place, model.elevation, boundary)

      group.add(lights.group)
      courtLights.push({ place, update: lights.update })
    }
    if (place.use?.includes('soccer'))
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
      const point = [x, z]

      return outdoor.find(({ place }) => occupies(point, place)) ?? null
    },
  })

  for (const place of places) {
    scene.add(place.group)
    pickables.set(place.group, place)
  }

  function prototype(kind, variant, lite) {
    const key = [kind, variant, lite].join(':')

    if (!prototypes.has(key)) {
      const group = buildCampusActor(kind, variant, lite)

      group.traverse((node) => {
        if (node.material) node.material = boundary.material(node.material)
      })

      // Bound the full model about its pivot so pitch, heading and scale
      // cannot cull a visible nose, wheel or head at the viewport edge.
      const sphere = new Box3()
        .setFromObject(group)
        .getBoundingSphere(new Sphere())

      group.userData.viewRadius = sphere.radius + sphere.center.length()
      prototypes.set(key, group)
    }

    return prototypes.get(key)
  }

  const destinations = new Map(
    places.filter((o) => o.entrance).map((o) => [o.place.id, o]),
  )

  const trafficClock = motionFrames(
    trafficController(actors).at,
    actors.map((actor) => actor.path),
  )

  const items = actors.map((place) => {
    const { kind, id } = place

    const look = ['runner', 'player', 'footballer', 'tennisPlayer'].includes(
      kind,
    )
      ? 'racer'
      : 'walker'

    const { variant, scale } = lookOf(look, id)
    const vehicle = ['shuttle', 'van', 'car'].includes(kind)
    const person = !vehicle && kind !== 'ball'

    const outfit = person
      ? (place.matchSide ?? variant)
      : kind === 'car'
        ? variant % 2
        : (place.lineNumber ?? 0)

    const group = new Group()

    const modelKind =
      kind === 'ball' && place.discipline
        ? place.discipline === 'tennis'
          ? 'tennisBall'
          : 'football'
        : kind

    const full = prototype(modelKind, outfit, false).clone()

    if (modelKind === 'tennisBall') full.add(tennisTrail())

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
      clipMaterial: boundary.material,
      halfLength: (frontOffset[kind] ?? 0.5) * group.scale.x,
      viewRadius: full.userData.viewRadius * group.scale.x,
      halfWidth:
        (kind === 'shuttle' ? 1.35 : vehicle ? 1.05 : 0.48) * group.scale.x,
      halfAxle: (halfAxleByKind[kind] ?? 0) * group.scale.x,
      halfTrack: kind === 'cycle' ? 0 : kind === 'shuttle' ? 1.2 : 0.9,
      full,
      lite,
      signal: vehicle ? roadLights.attach(group, kind) : null,
      destination: place.visit ? destinations.get(place.visit.place.id) : null,
      pose: null,
      anchor: [0, 0],
      limbs: limbPose(full),
      pedalLite: kind === 'cycle' ? limbPose(lite) : null,
      swimLite: kind === 'swimmer' ? limbPose(lite) : null,
      phase: 0,
    }

    pickables.set(group, o)

    return o
  })

  const shuttles = items.filter((o) => o.place.kind === 'shuttle')
  const byId = new Map(items.map((o) => [o.place.id, o]))

  for (const lights of courtLights)
    lights.players = items.filter(
      ({ place }) =>
        place.sport?.field === lights.place && place.kind === 'player',
    )

  let openBuilding = null,
    stairGuest = null,
    guests = []

  const frustum = new Frustum(),
    matrix = new Matrix4(),
    actorBounds = new Sphere()

  const ray = new Raycaster(),
    ndc = new Vector2()

  let selected = null,
    route = null

  const routeGroup = new Group()

  const reticle = selectionOutline(model.elevation)
  const shuttleMap = shuttleRouteLayer(model.elevation, model.buildings)

  scene.add(routeGroup, reticle.line, shuttleMap.line)

  const interiorStrokes = new Map()

  function shadeFurniture(section) {
    for (const floor of section.floors)
      floor.getObjectByName('inside')?.traverse((node) => {
        const key = node.userData.line

        if (
          !['line', 'detail', 'koline'].includes(key) ||
          node.material !== LINE[key]
        )
          return
        if (!interiorStrokes.has(key))
          interiorStrokes.set(key, LINE[key].clone())

        node.material = interiorStrokes.get(key)
      })
  }

  function showBuilding(nextBuilding) {
    if (openBuilding === nextBuilding) return
    if (openBuilding) openSection(openBuilding, false)

    openBuilding = nextBuilding
    guests = []
    stairGuest = null
    if (nextBuilding) {
      const furnished = Boolean(nextBuilding.section)

      openSection(nextBuilding, true)
      if (!furnished) shadeFurniture(nextBuilding.section)

      const { section, place, base } = nextBuilding

      section.anchor = project(section.center, base + 1)

      const kind = venueKind(place)

      const role = {
        class: ['教室里的学生', 'Classroom student'],
        reading: ['阅览学生', 'Student reader'],
        dorm: ['住校生', 'Student resident'],
        home: ['住户', 'Resident'],
        hotel: ['住客', 'Hotel guest'],
      }[kind] ?? ['访客', 'Visitor']

      guests = [...section.visitors, ...section.teachers].map((occupant, i) => {
        const { group, seat } = occupant

        if (pickables.has(group)) return pickables.get(group)

        const person = {
          place: {
            name: occupant.name ?? role[0] + ' ' + (i + 1),
            english: occupant.english ?? role[1] + ' ' + (i + 1),
            kind: occupant.kind ?? (kind === 'class' ? 'student' : 'guest'),
            mobile: true,
            id: occupant.id ?? place.id + '-guest-' + i,
          },
          building: nextBuilding,
          ...occupant,
          anchor: project(seat, base + 1.5),
          pose: { activity: 'enter', speed: 0, venue: place.name },
        }

        pickables.set(group, person)

        return person
      })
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

    const entrance = destinations.get(o?.pose?.entrance)

    const building = o?.shell
      ? o
      : (o?.building ?? entrance ?? (approach ? o.destination : null))

    showBuilding(exteriorOnly(building?.place) ? null : building)
    if (o?.destination && building?.section && building.section.shown !== 1)
      displayFloor(building, 1)
    if (o?.climbing) displayFloor(building, o.floor)
  }

  function setSelected(o) {
    if (selected === o) return

    openFor(o)

    setOutline(selected, pickables, false)
    selected = o
    reticle.line.material = o?.clipMaterial
      ? boundary.material(LINE.live)
      : LINE.live
    setOutline(o, pickables, true)
    if (!o) {
      reticle.update(null)
      syncRoute()
    }
  }

  let currentPath, routeOwner, routeFloorHeight
  const bumper = new Vector3()

  function syncRoute() {
    const p = selected?.pose
    const leg = p && 'route' in p ? p.route : selected?.place.path
    // Service legs change at each stop, but the guide follows the same road
    // from the bumper to the exit. An explicit empty leg ends the trace.
    const next = leg && p?.road && selected.halfAxle ? p.road : leg

    const floorHeight =
      next?.heightAt && selected?.layer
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

    if (!next) return

    route = selectedRoute(
      next,
      floorHeight !== undefined
        ? (x, y, along) => floorHeight + next.heightAt(along)
        : p.surfaceHeight != null
          ? () => p.surfaceHeight
          : (selected.destination?.routeHeight ?? model.elevation),
      selected.place.kind,
      selected.group.scale.x,
      model.boundary,
      (p) => project([p.x, p.z], p.y),
    )
    routeGroup.add(route.line)
  }

  let lastTime = 0

  function update(time, civil, restore, rain = 0) {
    const dt = Math.max(0, time - lastTime)

    lastTime = time

    const positions = trafficClock.at(time, civil, restore)
    const passengers = new Map()

    for (const [i, o] of items.entries()) {
      const position = positions[i]

      // A resting student leaves outdoor traffic. Keep the followed student
      // in the open lobby while their next walk is on hold.
      const pose =
        selected === o &&
        position.indoor &&
        position.entrance &&
        position.hidden
          ? { ...position, hidden: false }
          : position

      const { x, y, h } = pose

      if (o.place.kind === 'rider' && pose.carrier)
        passengers.set(
          pose.carrier,
          (passengers.get(pose.carrier) ?? 0) + (pose.partySize ?? 1),
        )

      const approach =
        pose.entranceDistance != null
          ? destinations.get(pose.entrance)
          : o.destination

      const base = approach
        ? approach.walkHeight(x, y, pose.entranceDistance ?? pose.distance)
        : (pose.surfaceHeight ?? model.elevation(x, y)) + (pose.altitude ?? 0)

      const indoors = pose.indoor ? destinations.get(pose.indoor) : null

      if ((o.building ?? null) !== indoors) {
        o.building = indoors
        o.floor = indoors ? 1 : undefined
      }

      let heading = h

      if (o.place.kind === 'cycle') {
        if (o.pose && !o.pose.hidden && !pose.hidden && !restore) {
          const metres = Math.hypot(x - o.pose.x, y - o.pose.y)

          o.phase += crankAdvance(metres / o.group.scale.x)
        }
      } else if (
        o.place.kind === 'student' &&
        !pose.indoor &&
        !pose.bend &&
        !pose.seated &&
        pose.speed > 0 &&
        o.pose &&
        !o.pose.hidden &&
        !pose.hidden &&
        !restore
      ) {
        const dx = x - o.pose.x
        const dy = y - o.pose.y
        const metres = Math.hypot(dx, dy)

        // A new trip may start elsewhere on the map after a clock change.
        if (metres < 4) {
          heading = metres > 0.00001 ? Math.atan2(dy, dx) : -o.group.rotation.y
          o.phase += metres * 4.5
        }
      } else if (o.person && !pose.seated && pose.speed > 0.05)
        o.phase += dt * pose.speed * 4.5

      if (
        o.place.kind === 'rider' &&
        !pose.hidden &&
        pose.activity === 'waiting'
      ) {
        const date = Math.floor(civil / 24)

        if (o.waitingDate !== date) {
          o.waitingDate = date
          o.waitingOffset =
            10 *
            dailySample(date, o.place.id, 'waiting at stop', o.place.worldSeed)
        }

        const t = (time + o.waitingOffset) % 10

        const detail =
          rain > 0.3
            ? 'waitingInRain'
            : t < 4
              ? 'checkingShuttle'
              : 'watchingForShuttle'

        if (detail === 'watchingForShuttle')
          heading += 0.52 * Math.sin(((t - 4) * Math.PI) / 3)

        o.pose = { ...pose, detail, gestureTime: t }
      } else if (rain > 0.3 && breakGestures[pose.detail]) {
        o.pose = { ...pose, detail: 'umbrellaBreak' }
      } else o.pose = pose

      o.signal?.(pose, time)
      if (o.place.kind === 'shuttle')
        setShuttleDoors(
          o.full,
          doorOpening(pose.activity === 'boarding' ? pose.atStop : null),
        )

      o.offPlate =
        !pose.hidden && !boundary.touches(pose, o.halfLength, o.halfWidth)
      if (selected === o) openFor(o)
      if (o.halfAxle)
        placeRoadVehicle(
          o.group,
          pose,
          model.elevation,
          o.halfAxle,
          o.halfTrack,
        )
      else {
        const bend = pose.bend ?? Number(Boolean(pose.seated))

        const seated =
          -bend * sittingDrop(0.45, o.group.scale.y) * o.group.scale.y

        o.group.position.set(x, base + seated, y)
        o.group.rotation.y = -heading
      }

      o.anchor = project(
        [x, y],
        o.group.position.y +
          (o.place.kind === 'ball' || o.place.kind === 'swimmer'
            ? 0.13
            : o.place.kind === 'shuttle'
              ? 3.5
              : 1.74),
      )
    }

    for (const bus of shuttles) bus.riders = passengers.get(bus.place.id) ?? 0
  }

  function anchorAtTop(item, bounds) {
    const point = topCenter(bounds)

    item.anchor = project([point.x, point.z], point.y)

    return point
  }

  function animateActor(o, rain) {
    const p = o.pose
    const running = p.activity === 'running' && p.speed > 0.05

    const task =
      breakGestures[p.detail] ??
      (o.place.kind === 'swimmer'
        ? p.detail
        : o.place.kind === 'tennisPlayer' || p.activity === 'footballKick'
          ? p.activity
          : running || (o.place.kind === 'footballer' && p.speed > 0.05)
            ? 'running'
            : p.detail === 'checkingShuttle' ||
                (o.place.kind === 'player' && !p.walkingHome)
              ? p.detail
              : undefined)

    o.limbs(
      o.phase,
      p.speed > 0.05,
      p.bend ?? p.seated,
      !p.indoor && p.activity !== 'boardingShuttle' && rain > 0.3,
      p.carryBall,
      sittingDrop(0.45, o.group.scale.y),
      task,
      task && {
        time: p.gestureTime,
        handHeight:
          p.handHeight != null ? p.handHeight / o.group.scale.y : undefined,
      },
    )
  }

  function render(day, hovered, weather = day.weather(), target) {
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

    openBuilding?.section?.lightTables?.(day.civilHours(), dusk)
    openBuilding?.section?.lightBedrooms?.(dusk)
    for (const pool of ambientPools) pool.userData.setDusk(dusk)

    for (const lights of courtLights) lights.update(hour, dusk, lights.players)

    shade(weather.shade)
    if (openBuilding)
      for (const [key, material] of interiorStrokes) {
        material.color
          .copy(LINE[key].color)
          .lerp(LINE.live.color, key === 'detail' ? 0.16 : 0.27)
        material.resolution.copy(LINE[key].resolution)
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
        p.bend > 0 ||
        p.seated ||
        selected === o ||
        !o.lite

      o.group.visible = !p.hidden && near
      o.full.visible = full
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
      if (o.group.visible && p.opacity < 1) fading.apply(o.group, p.opacity)
    }

    renderer.render(scene, camera)
    fading.restore()
  }

  // Measure moving models before framing them. Visibility is decided later
  // using the final camera, so a followed vehicle can enter the viewport.
  function prepare(day, hovered) {
    const civil = day.civilHours()
    const { rain } = day.weather()

    for (const o of items) {
      if (
        o.pose &&
        !o.pose.hidden &&
        (o === selected || o === hovered || o.pose.carryBall)
      )
        animateActor(o, rain)
    }

    for (const guest of guests) {
      const { group, layer } = guest

      if (!layer.visible) continue

      guest.pose = positionOccupant(
        guest,
        openBuilding,
        occupantTime(guest, openBuilding, day.hour() * 15, civil),
        civil,
      )

      const { x, y, z } = group.position
      const height = y + layer.position.y

      guest.footHeight = Math.max(openBuilding.base + layer.position.y, height)
      guest.anchor = project(
        [x, z],
        height +
          (guest.kind === 'ball'
            ? 0.12 * group.scale.x
            : 1.74 * Math.cos(group.rotation.z)),
      )
    }

    if (stairGuest) {
      const { section, base } = openBuilding
      const { group } = stairGuest

      const clock = occupantTime(
        stairGuest,
        openBuilding,
        day.hour() * 15,
        civil,
      )

      const p = section.climber.pose(clock)
      const open = venueOpen(civil, openBuilding.place, Math.max(2, p.floor))
      const movingFloor = section.floors[p.floor - 1]

      if (
        open &&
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
      stairGuest.layer = movingFloor
      stairGuest.pose = {
        ...p,
        venue: openBuilding.place.name,
        activity: open ? p.activity : 'closed',
        speed: open ? p.speed : 0,
        hidden: !open,
      }
      stairGuest.animate(
        clock * p.speed * 4.5,
        open && p.speed > 0,
        false,
        false,
      )
      stairGuest.anchor = project([p.x, p.y], foot + 1.74)
    }

    for (const o of items) {
      if (o.pose?.activity !== 'carryingBall' || o.pose.hidden) continue

      const holder = byId.get(o.pose.carrier)
      const hand = holder?.full.getObjectByName('armL')

      if (hand) hand.localToWorld(o.group.position.set(0.045, -0.63, 0.09))
    }

    syncRoute()

    const reach = frontOffset[selected?.place.kind]
    const front = reach && selected.group.localToWorld(bumper.set(reach, 0, 0))

    const stop = route?.update(selected?.pose, day.elapsed, front, day.paused)

    const bounds = reticle.update(selected)

    if (bounds) {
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

  function hit(px, py, width, height) {
    ray.setFromCamera(
      ndc.set((2 * px) / width - 1, 1 - (2 * py) / height),
      camera,
    )

    return visibleHit(ray, scene.children, pickables, boundary.inside)
  }

  return {
    places,
    items,
    update,
    prepare,
    render,
    setSignLocale,
    indoorActor(id) {
      return stairGuest?.place.id === id
        ? stairGuest
        : guests.find((guest) => guest.place.id === id)
    },
    hit,
    setSelected,
    showShuttleRoute: shuttleMap.show,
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
        if (Array.isArray(o.material)) {
          for (const material of o.material) materials.add(material)
        } else if (o.material) materials.add(o.material)
      })
      geometries.forEach((g) => g.dispose())

      const shared = new Set([...Object.values(FILL), ...Object.values(LINE)])

      for (const m of materials)
        if (!shared.has(m)) {
          m.map?.dispose()
          m.dispose()
        }

      fading.dispose()
      boundary.dispose(materials)
      renderer.dispose()
    },
  }
}
