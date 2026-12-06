import {
  selectionText,
  nextTagVisible,
} from '../post/components/factory-yard/vendor/yard/kernel/selection'
import { cameraBlend } from '../post/components/factory-yard/vendor/yard/kernel/math'
import {
  compass,
  kmh,
} from '../post/components/factory-yard/vendor/yard/kernel/road-readout'
import { displayFloor } from './architecture'
import { MOUSE, TOUCH } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { serviceMarker } from './shuttle-stop'
import { shuttleItinerary } from './shuttle-lines'
import { campusDayType, weekday } from './teaching-day'
import { fieldActivity } from './outdoor-games'
import { exteriorOnly, venueActivity } from './venues'
import { campusDay, selectionStatus, shuttleSelection } from './simulation'
import { paperLayer } from './plate'
import { FILL, NIGHT } from '../post/components/factory-yard/vendor/yard/theme'
import { createWorld } from './solid-world'
import { palette, present } from '../post/components/factory-yard/presentation'
import { bounds } from './model'
import {
  landmarkFrame,
  nearestGround,
  siteAt,
  stationPins,
  vehicleLocation,
} from './navigation'
import { makeProjection } from './projection'
import { makeGrounds } from './grounds'
import { labels, landmarkKeys, placeName, serviceStopName } from './landmarks'

export function mountCampus(
  canvas,
  land,
  model,
  cover,
  { onSelect, language, actors, onState, onStopPositions, onCloseStops },
) {
  const ctx = land.getContext('2d')

  if (!ctx) throw new Error('Canvas unavailable')

  const projection = makeProjection()
  const { direction, camera, right, up } = projection
  const grounds = makeGrounds(model, cover, projection)
  const world = createWorld(canvas, model, cover, actors, projection)
  const { places } = world

  const box = bounds([
    ...grounds.rim,
    ...grounds.baseRim,
    ...places.flatMap(({ box }) => [
      [box.minX, box.minY],
      [box.maxX, box.maxY],
    ]),
  ])

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const day = campusDay(reduced.matches, model.worldSeed)
  const transfer = shuttleSelection()

  const paper = paperLayer(grounds, {
    ...NIGHT.fill,
    ...NIGHT.line,
    ...NIGHT.text,
    ko: NIGHT.fill.kob,
    'ko-deck': NIGHT.fill.kod,
  })

  const vehicles = world.items.filter((o) =>
    ['shuttle', 'van', 'car', 'cycle'].includes(o.place.kind),
  )

  const stops = new Set(model.shuttleLines?.flat() ?? [])

  let following = false

  let followLift = 0,
    followShift = 0

  let viewId = ''
  let goal = null
  let manual = false
  let lastFrame = performance.now()

  let hover = null
  let pendingHover = null
  let stationAnchors = []
  let displayedStations, displayedBerths, lineBounds
  let stationFocus
  let stationFrame = null
  let visible = true
  let night = false
  let ink

  function updateInk() {
    const colors = palette()

    ink = Object.fromEntries(
      Object.entries(colors).map(([key, value]) => [key.slice(2), value]),
    )
    world.theme(colors)

    invalidate()
  }

  const controls = new OrbitControls(camera, canvas)

  controls.enableDamping = !reduced.matches
  controls.dampingFactor = 0.12
  controls.enableRotate = false
  controls.screenSpacePanning = true
  controls.zoomToCursor = true
  controls.mouseButtons = {
    LEFT: MOUSE.PAN,
    MIDDLE: MOUSE.DOLLY,
    RIGHT: MOUSE.PAN,
  }
  controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN }

  const named = places.filter((o) => o.place.name)

  const markers = labels
    .map((name) => named.find((o) => o.place.name === name))
    .filter(Boolean)

  let width = 0,
    height = 0,
    fitZoom = 1,
    homeView = true,
    selected = null,
    ticket = 0

  let down = null

  function transform() {
    return {
      x: width / 2 - controls.target.dot(right) * camera.zoom,
      y: height / 2 + controls.target.dot(up) * camera.zoom,
    }
  }

  let previousReadout = ''

  function selectedVenue() {
    return selected?.section
      ? venueActivity(
          selected.place,
          day.elapsed,
          day.civilHours(),
          selected.section.shown,
        )
      : null
  }

  function publish() {
    const venue = selectedVenue()
    const p = selected?.pose
    const kind = selected?.place.kind
    const stop = serviceMarker(kind, p)
    const vehicle = vehicles.includes(selected)

    const snapshot = {
      buildingId: selected?.building?.place.id,
      fieldActivity:
        kind === 'sport'
          ? fieldActivity(selected.place, world.items)
          : undefined,
      clock: day.clock(),
      weekday: weekday(day.civilHours()),
      dayType: campusDayType(day.civilHours()),
      viewId,
      homeView,
      zoomRatio: Math.round((camera.zoom / fitZoom) * 10) / 10,
      levels: selected?.levels,
      floorMode: selected?.section?.shown,
      hasProgramme: Boolean(
        selected?.section?.programmeRooms?.[selected.section.shown],
      ),
      hasShop: Boolean(selected?.section?.shop),
      hasFoodCounter: Boolean(selected?.section?.foodCounter),
      hasTeachingRoom: Boolean(selected?.section?.teachingRoom),
      hasDrawingStudio: Boolean(selected?.section?.drawingStudio),
      computerLabs: Object.keys(selected?.section?.computerLabs ?? {}),
      meetingRooms: Object.keys(selected?.section?.meetingRooms ?? {}),
      visitorFloor: selected?.floor,
      venueAction: venue?.action,
      period: venue?.period,
      services: selected?.section?.services,
      night,
      weather: day.weather().word,
      paused: day.paused,
      following,
      status: selectionStatus(
        selected?.place,
        p?.activity ?? venue?.action,
        language(),
        p,
        selected?.section?.shown,
      ),
      ...(vehicle &&
        vehicleLocation(p, selected.place.path, stops, language())),
      direction: Number.isFinite(p?.h) && vehicle ? compass(p.h) : null,
      speed: Number.isFinite(p?.speed) ? kmh(p.speed) : null,
      venue: p?.venue ? placeName({ name: p.venue }, language()) : undefined,
      destination:
        language() === 'en'
          ? (p?.destinationEnglish ?? p?.destination)
          : p?.destination,
      lap: p?.lap,
      score: p?.score,
      teamScores: p?.teamScores,
      carrier: p?.carrier,
      stopName: serviceStopName(kind, stop?.number, language(), stop?.station),
      atStop: stop?.atStop,
      inbound: p?.inbound,
      riders: kind === 'shuttle' ? selected.riders : null,
    }

    const key = JSON.stringify(snapshot)

    if (key !== previousReadout) {
      previousReadout = key
      onState(snapshot)
    }

    return snapshot
  }

  function choose(o, handoff = false) {
    if (selected === o) return

    if (o && stationAnchors.length) closeStops()

    selected = o
    world.setSelected(o)

    hover = null
    if (!handoff) {
      following = false
      transfer.select(o)
    }

    onSelect(o?.place ?? null)
    publish()
    invalidate()
  }

  function toggleFollow() {
    if (!selected?.place.mobile) return

    following = !following
    if (following) {
      homeView = false
      manual = false
      measureFollowSpace()
    }

    publish()
    invalidate()
  }

  function cycle(step) {
    const available = vehicles.filter((o) => !o.pose?.hidden && !o.offPlate)

    if (!available.length) return

    const index = available.indexOf(selected)

    const o =
      available[
        index < 0
          ? step > 0
            ? 0
            : available.length - 1
          : (index + step + available.length) % available.length
      ]

    choose(o)
  }

  function updateSimulation(restore = day.paused && !day.shifting) {
    world.update(day.elapsed, day.civilHours(), restore, day.weather().rain)

    const next = transfer.update(world.items)

    if (next) choose(next, true)

    const isNight = day.darkness() >= 0.5

    if (isNight !== night) {
      night = isNight
      present('night', night)
    }
  }

  function resume() {
    lastFrame = performance.now()
    if (visible && !document.hidden) invalidate()
  }

  function togglePause() {
    day.toggle()
    resume()
    publish()
    invalidate()
  }

  function skip() {
    day.skip(reduced.matches)
    if (!day.shifting) updateSimulation(true)

    resume()
  }

  function cycleDay() {
    day.cycleDay()
    updateSimulation(true)
    publish()
    resume()
  }

  function draw(now) {
    ticket = 0
    if (!width || !height) return

    // Pick against the last displayed frame, then track that object's new pose.
    if (pendingHover) {
      hover = hit(...pendingHover)
      pendingHover = null
      canvas.classList.toggle('over', Boolean(hover))
    }

    const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000))

    lastFrame = Math.max(lastFrame, now)
    if (visible && !document.hidden && (!day.paused || day.shifting)) {
      day.tick(dt)
      updateSimulation()
      invalidate()
    }

    let nextStop = world.prepare(day, hover)

    if (
      selected?.offPlate ||
      (selected?.pose?.hidden && !selected.pose.walkingHome)
    ) {
      choose(null)
      nextStop = null
    }
    if (hover?.pose?.hidden || hover?.offPlate) pointerLeave()

    const k = cameraBlend(dt, reduced.matches)

    if (goal?.room) goal = roomView(goal.room)
    if (goal || (following && selected)) {
      const [x, y] =
        following && selected
          ? (selected.focus ?? selected.anchor)
          : [goal.x, goal.y]

      const tx = controls.target.dot(right),
        ty = -controls.target.dot(up)

      const gz = goal?.zoom ?? camera.zoom
      const gx = following ? x + followShift / gz : x
      const gy = following ? y + followLift / gz : y

      const atZoom = Math.abs(camera.zoom - gz) < 0.002
      const centered = Math.hypot(gx - tx, gy - ty) * gz < 0.1
      // A moving target can cross even a tiny arrival threshold every frame.
      // Let it keep Yard's continuous pan response as it slows or sets off.
      const pan = !following && centered ? 1 : k

      setCamera(
        tx + (gx - tx) * pan,
        ty + (gy - ty) * pan,
        atZoom ? gz : camera.zoom + (gz - camera.zoom) * k,
      )
      if ((atZoom && (following || centered)) || reduced.matches) goal = null
      if (goal || (following && !centered && !reduced.matches)) invalidate()
    }

    controls.update(dt)

    if (manual) {
      const x = controls.target.dot(right),
        y = -controls.target.dot(up)

      const [gx, gy] = nearestGround(grounds.rim, x, y)
      const distance = Math.hypot(gx - x, gy - y)

      if (distance > 0.001) {
        const amount = distance > 1 ? k : 1

        const dx = (gx - x) * amount,
          dy = (gy - y) * amount

        for (const v of [controls.target, camera.position])
          v.addScaledVector(right, dx).addScaledVector(up, -dy)

        invalidate()
      }
    }

    const zoom = camera.zoom

    if (!goal) {
      const current = siteAt(
        markers,
        controls.target.dot(right),
        -controls.target.dot(up),
        zoom,
        fitZoom,
      )

      if (current !== viewId) {
        viewId = current
        publish()
      }
    }

    const { x, y } = transform()

    if (
      stationAnchors.length &&
      (!stationFrame ||
        x !== stationFrame.x ||
        y !== stationFrame.y ||
        zoom !== stationFrame.zoom)
    ) {
      stationFrame = { x, y, zoom }

      const points = stationAnchors.map(({ id, anchor }) => ({
        id,
        x: Math.round(x + anchor[0] * zoom),
        y: Math.round(y + anchor[1] * zoom),
      }))

      onStopPositions(stationPins(points, width, height, stationFocus?.id))
    }

    const ratio = land.width / width

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)

    const weather = day.weather()

    paper.draw(ctx, {
      width,
      height,
      ratio,
      x,
      y,
      zoom,
      ink,
      dusk: weather.shade,
    })

    world.render(day, hover, weather, controls.target)

    const { status, stopName, atStop, destination } = publish()

    const { fog } = weather

    if (fog > 0) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(zoom, zoom)
      ctx.clip(grounds.outline)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)

      const veil = ctx.createLinearGradient(0, 0, 0, height)

      veil.addColorStop(0, '#' + FILL.deck.color.getHexString())
      veil.addColorStop(1, 'transparent')
      ctx.globalAlpha = fog * 0.62
      ctx.fillStyle = veil
      ctx.fillRect(0, 0, width, height)
      ctx.restore()
    }

    const lang = language()
    const cn = lang === 'zh'

    const caption = (o, detail) =>
      selectionText(placeName(o.place, lang), detail)

    function tag(id, anchor, text) {
      present(
        id,
        anchor
          ? {
              x: Math.round(x + anchor[0] * zoom),
              y: Math.round(y + anchor[1] * zoom),
              text,
            }
          : null,
      )
    }

    tag('tagSel', selected?.anchor, selected && caption(selected, status))

    const hovered = hover !== selected ? hover : null

    tag(
      'tagHover',
      hovered?.anchor,
      hovered &&
        caption(
          hovered,
          hovered.shell &&
            !exteriorOnly(hovered.place) &&
            !hovered.section?.cut.visible
            ? cn
              ? '查看内部'
              : 'Look inside'
            : '',
        ),
    )

    const markerName =
      stopName || (destination && placeName({ name: destination }, lang))

    if (!markerName) nextStop = null
    if (nextStop) {
      const sx = x + nextStop[0] * zoom,
        sy = y + nextStop[1] * zoom

      const anchor = [
        x + selected.anchor[0] * zoom,
        y + selected.anchor[1] * zoom,
      ]

      if (!nextTagVisible([sx, sy], anchor, width, height)) nextStop = null
    }

    const stopLabel = atStop
      ? ['本站', 'At']
      : [stopName ? '下一站' : '目的地', 'Next']

    tag('tagStop', nextStop, selectionText(stopLabel[cn ? 0 : 1], markerName))
  }

  function invalidate() {
    if (!ticket) ticket = requestAnimationFrame(draw)
  }

  function aim(x, y, zoom) {
    manual = false
    goal = {
      x,
      y,
      zoom: Math.max(controls.minZoom, Math.min(controls.maxZoom, zoom)),
    }
    invalidate()
  }

  function setCamera(x, y, zoom) {
    controls.target.copy(right).multiplyScalar(x).addScaledVector(up, -y)
    camera.position.copy(controls.target).addScaledVector(direction, 4000)
    camera.zoom = Math.max(controls.minZoom, Math.min(controls.maxZoom, zoom))
    camera.updateProjectionMatrix()
    controls.update()
  }

  function home(instant = false) {
    if (stationAnchors.length) closeStops()

    homeView = true
    manual = false
    following = false
    viewId = ''
    publish()
    if (instant === true) {
      goal = null
      setCamera((box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2, fitZoom)
      invalidate()
    } else aim((box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2, fitZoom)
  }

  function locate(id, select = true) {
    if (stationAnchors.length) closeStops()

    const o =
      places.find((p) => p.place.id === id) ??
      world.items.find((p) => p.place.id === id) ??
      world.indoorActor(id)

    if (!o) return home()

    following = false
    viewId = id
    homeView = false
    if (select) choose(o)
    else {
      choose(null)
      publish()
      invalidate()
    }

    if (o.place.mobile) {
      const zoom =
        o.place.sport || o.place.venueId
          ? Math.min(width / 27, height / 20, 52)
          : Math.min(width / 85, height / (85 * 0.74), fitZoom * 18)

      aim(...o.anchor, zoom)
    } else {
      const target = landmarkFrame(o.box, width, height)

      aim(target.x, target.y, target.zoom)
    }
  }

  function closeStops() {
    if (stationAnchors.length) {
      goal = null
      world.showShuttleRoute([])
    }

    displayedStations = null
    stationAnchors = []
    stationFrame = null
    onStopPositions([])
    onCloseStops?.()
  }

  function showStops(stations, focusId, lineNumber, inbound = false, busId) {
    if (!stations.length) return closeStops()

    choose(null)
    homeView = false
    following = false
    stationFrame = null

    const services = vehicles.filter(
      ({ place }) => place.lineNumber === lineNumber && place.boardingStops,
    )

    const selectedService =
      services.find(({ place }) => place.id === busId) ?? services[0]

    const berths = selectedService?.place.boardingStops[Number(inbound)]
    const routeChanged = displayedStations !== stations

    if (routeChanged || displayedBerths !== berths) {
      displayedStations = stations
      displayedBerths = berths

      const paths = shuttleItinerary(stations, model.shuttleLinks ?? [])
      const kerbs = new Map()

      for (const { place } of services)
        for (const [id, point] of place.boardingStops[Number(inbound)])
          kerbs.set(id, point)

      const onMap = (point) =>
        projection.project(point, model.elevation(...point))

      stationAnchors = stations.map(({ id, center }) => ({
        id,
        anchor: onMap(berths?.get(id) ?? kerbs.get(id) ?? center),
      }))
      lineBounds = bounds([
        ...stationAnchors.map((s) => s.anchor),
        ...paths.flatMap((path) => path.map(onMap)),
      ])
      if (routeChanged) world.showShuttleRoute(paths)
    }

    stationFocus = stationAnchors.find((s) => s.id === focusId)
    frameStops()
  }

  function frameStops() {
    if (stationFocus) {
      aim(...stationFocus.anchor, Math.min(width / 100, height / 75))

      return
    }

    const frame = landmarkFrame(lineBounds, width - 72, height - 48)

    aim(frame.x, frame.y, frame.zoom)
  }

  function zoomBy(factor) {
    homeView = false
    aim(
      goal?.x ?? controls.target.dot(right),
      goal?.y ?? -controls.target.dot(up),
      (goal?.zoom ?? camera.zoom) * factor,
    )
  }

  function freeStage() {
    const card = canvas.parentElement
      ?.querySelector('#card:not([hidden])')
      ?.getBoundingClientRect()

    if (!card?.width || !card.height) return { width, height }

    const stage = canvas.getBoundingClientRect()

    // Narrow layouts dock the card below the map, wide layouts on its right.
    if (card.top - stage.top > card.left - stage.left)
      return { width, height: Math.max(1, card.top - stage.top - 8) }

    return { width: Math.max(1, card.left - stage.left - 8), height }
  }

  function measureFollowSpace() {
    if (!following) return

    const space = freeStage()

    followLift = (height - space.height) / 2
    followShift = space.width < width / 2 ? (width - space.width) / 2 : 0
    invalidate()
  }

  function inspect(target) {
    if (!selected?.section) return

    const { section, base, place } = selected
    let outline = place.rings[0]

    let bottom = base

    if (target) {
      let level = 1

      const rooms = {
        programme: section.programmeRooms?.[section.shown],
        shop: section.shop,
        studio: section.drawingStudio,
        foodCounter: section.foodCounter,
      }

      const room =
        rooms[target] ??
        section.computerLabs?.[target] ??
        section.meetingRooms?.[target]

      if (room) {
        outline =
          target === 'shop' && place.name === '莘莘美食城'
            ? place.rings[0]
            : room.corners
        level = room.level
      } else {
        if (target !== 'kiosk' && target !== 'classroom') return

        outline = target === 'kiosk' ? section.kioskBay : section.teachingRoom
        if (!outline) return
        if (target === 'classroom') level = place.teachingLevel ?? 1
      }

      bottom += (level - 1) * section.storey
      displayFloor(selected, Math.floor(level))
      publish()
    }

    const highest = section.shown > 0 ? section.shown : section.floors.length
    const offset = section.floors[highest - 1].position.y
    const z = target === 'shop' ? bottom + 2.4 : base + offset + section.storey

    // Measure the visible stage in draw(), after the new floor's card has
    // laid out its rows and buttons. Narrow cards can gain or lose a row.
    manual = false
    goal = {
      room: bounds(
        outline.flatMap((p) => [
          projection.project(p, bottom),
          projection.project(p, z),
        ]),
      ),
    }
    invalidate()
  }

  function roomView(b) {
    const { width: roomWidth, height: roomHeight } = freeStage()

    const zoom = Math.max(
      controls.minZoom,
      Math.min(
        controls.maxZoom,
        0.94 *
          Math.min(
            roomWidth / (b.maxX - b.minX + 8),
            roomHeight / (b.maxY - b.minY + 8),
          ),
      ),
    )

    return {
      x: (b.minX + b.maxX) / 2 + (width - roomWidth) / (2 * zoom),
      y: (b.minY + b.maxY) / 2 + (height - roomHeight) / (2 * zoom),
      zoom,
    }
  }

  function resize() {
    const r = canvas.getBoundingClientRect()

    if (!r.width || !r.height) return

    const first = width === 0

    width = r.width
    height = r.height
    measureFollowSpace()

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)

    world.resize(width, height, pixelRatio)
    land.width = Math.round(width * pixelRatio)
    land.height = Math.round(height * pixelRatio)
    Object.assign(camera, {
      left: -width / 2,
      right: width / 2,
      top: height / 2,
      bottom: -height / 2,
    })
    fitZoom = landmarkFrame(box, width, height).zoom
    controls.minZoom = fitZoom * 0.6
    controls.maxZoom = Math.max(72, fitZoom * 36)
    camera.updateProjectionMatrix()
    if (first && width < 600 && markers.length) {
      home(true)
      locate(markers[0].place.id, false)
      setCamera(goal.x, goal.y, goal.zoom)
      goal = null
    } else if (stationAnchors.length && !manual) frameStops()
    else if (homeView) home(true)
    else invalidate()
  }

  function pointerDown(e) {
    if (!e.isPrimary) {
      down = null
      moved()

      return
    }

    down = [e.clientX, e.clientY, performance.now()]
  }

  function pointerUp(e) {
    if (
      !down ||
      e.button !== 0 ||
      !e.isPrimary ||
      performance.now() - down[2] > 700 ||
      Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5
    ) {
      down = null

      return
    }

    down = null

    pendingHover = null
    choose(hit(e.clientX, e.clientY))
  }

  function hit(clientX, clientY) {
    const rect = canvas.getBoundingClientRect()

    const px = clientX - rect.left,
      py = clientY - rect.top

    return world.hit(px, py, width, height)
  }

  function pointerMove(e) {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= 6) {
      following = false
      moved()
      publish()
    }
    if (e.pointerType === 'touch' || e.buttons) return

    pendingHover = [e.clientX, e.clientY]
    invalidate()
  }

  function pointerLeave() {
    pendingHover = null
    hover = null
    canvas.classList.remove('over')
    invalidate()
  }

  function key(e) {
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.target.closest?.('select, input, textarea, details') ||
      ([' ', 'Enter'].includes(e.key) && e.target.closest?.('button'))
    )
      return
    if (e.key === 'Enter' && e.target === canvas) {
      e.preventDefault()
      if (!e.repeat) choose(world.hit(width / 2, height / 2, width, height))

      return
    }
    if (e.key.startsWith('Arrow')) {
      if (e.shiftKey) return

      following = false
      moved()

      const step = controls.keyPanSpeed

      const dx =
        e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0

      const dy = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0

      controls.pan(dx, dy)
      e.preventDefault()
      publish()

      return
    }

    const shortcuts = {
      escape: () => (stationAnchors.length ? closeStops() : choose(null)),
      f: toggleFollow,
      ']': () => cycle(1),
      '[': () => cycle(-1),
      ' ': togglePause,
      n: e.shiftKey ? cycleDay : skip,
      '+': () => zoomBy(1.4),
      '=': () => zoomBy(1.4),
      '-': () => zoomBy(1 / 1.4),
      _: () => zoomBy(1 / 1.4),
      0: home,
      home,
    }

    const place = markers.find(
      (m) => landmarkKeys[m.place.name] === e.key.toUpperCase(),
    )

    const act =
      shortcuts[e.key.toLowerCase()] ??
      (place ? () => locate(place.place.id, false) : null)

    if (!act) return

    e.preventDefault()
    if (!e.repeat || ['+', '=', '-', '_'].includes(e.key)) act()
  }

  const cancelPointer = () => {
    down = null
  }

  const moved = () => {
    manual = !following
    homeView = false
    goal = null
  }

  controls.addEventListener('change', invalidate)
  canvas.addEventListener('wheel', moved, { passive: true })
  window.addEventListener('keydown', key)
  canvas.addEventListener('pointermove', pointerMove)
  canvas.addEventListener('pointerleave', pointerLeave)
  canvas.addEventListener('pointerdown', pointerDown)
  canvas.addEventListener('pointerup', pointerUp)
  canvas.addEventListener('pointercancel', cancelPointer)

  const observer = new ResizeObserver(resize)
  const cardObserver = new ResizeObserver(measureFollowSpace)
  const card = canvas.parentElement?.querySelector('#card')

  if (card) cardObserver.observe(card)

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    resume()
  })

  visibility.observe(canvas)
  document.addEventListener('visibilitychange', resume)
  world.update(0)
  observer.observe(canvas)
  updateInk()
  resize()

  return {
    home,
    locate,
    showStops,
    inspect,
    showFloor(shown) {
      if (!selected?.section) return

      displayFloor(selected, shown)
      publish()
      inspect()
    },
    zoomBy,
    togglePause,
    skip,
    cycleDay,
    toggleFollow,
    cycle,
    updateInk,
    setLocale(locale) {
      world.setSignLocale(locale)
      invalidate()
    },
    clearSelection() {
      choose(null)
    },
    invalidate,
    dispose() {
      world.dispose()
      observer.disconnect()
      cardObserver.disconnect()
      controls.dispose()
      cancelAnimationFrame(ticket)
      visibility.disconnect()
      document.removeEventListener('visibilitychange', resume)
      canvas.removeEventListener('wheel', moved)
      window.removeEventListener('keydown', key)
      canvas.removeEventListener('pointermove', pointerMove)
      canvas.removeEventListener('pointerleave', pointerLeave)
      canvas.removeEventListener('pointerdown', pointerDown)
      canvas.removeEventListener('pointerup', pointerUp)
      canvas.removeEventListener('pointercancel', cancelPointer)
    },
  }
}
