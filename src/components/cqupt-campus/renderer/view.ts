import {
  palette,
  present,
} from '@/pages/post/components/factory-yard/presentation'
import { cameraBlend } from '@/pages/post/components/factory-yard/vendor/yard/kernel/math'
import { NIGHT } from '@/pages/post/components/factory-yard/vendor/yard/theme'
import { MOUSE, TOUCH } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { labels } from '../data/landmarks'
import { bounds } from '../kernel/model'
import { makeProjection } from '../kernel/projection'
import { campusDay, shuttleSelection } from '../sim/simulation'
import { displayFloor } from '../world/buildings/architecture'
import { makeGrounds } from '../world/grounds'
import { landmarkFrame, nearestGround, siteAt } from './navigation'
import { paperLayer } from './plate'
import { touchPan } from './touch-pan'
import { createWorld } from './solid-world'
import type { Bounds } from '../kernel/footprint'
import type { Coordinate } from '../kernel/geo-types'
import type { CampusModel } from '../kernel/model-types'
import type {
  CampusPlace,
  CampusSnapshot,
  Locale,
  StationPin,
} from '../page-types'
import type { CampusActor } from '../sim/traffic/actor-types'
import type { SiteItem, WorldItem } from './scene-types'
import { viewKeyboard, viewPointer } from './view-input'
import { drawGroundFog, drawViewOverlay } from './view-overlay'
import { viewReadout } from './view-readout'
import { inspectBounds, roomFrame } from './view-room'
import { viewStations } from './view-stations'

interface ViewOptions {
  onSelect: (place: CampusPlace | null) => void
  language: () => Locale
  actors: CampusActor[]
  onState: (snapshot: CampusSnapshot) => void
  onStopPositions: (pins: StationPin[]) => void
  onCloseStops?: () => void
}
type Goal =
  | { x: number; y: number; zoom: number; room?: never }
  | { room: Bounds; x?: never; y?: never; zoom?: never }

export function mountCampus(
  canvas: HTMLCanvasElement,
  land: HTMLCanvasElement,
  model: CampusModel,
  cover: readonly string[],
  {
    onSelect,
    language,
    actors,
    onState,
    onStopPositions,
    onCloseStops,
  }: ViewOptions,
) {
  const context = land.getContext('2d')

  if (!context) throw new Error('Canvas unavailable')

  const ctx: CanvasRenderingContext2D = context
  const projection = makeProjection()
  const { direction, camera, right, up } = projection
  const grounds = makeGrounds(model, cover, projection)
  const pan = touchPan(canvas, land, camera)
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
  const transfer = shuttleSelection<WorldItem>()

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

  const stops = [...new Set(model.shuttleLines?.flat() ?? [])]

  let following = false

  let followLift = 0,
    followShift = 0

  let viewId = ''
  let goal: Goal | null = null
  let manual = false
  let lastFrame = performance.now()

  let hover: WorldItem | null = null
  let pendingHover: Coordinate | null = null
  let visible = true
  let night = false
  let ink: Record<string, string> = {}

  function updateInk() {
    const colors = palette()

    ink = Object.fromEntries(
      Object.entries(colors).map(([key, value]) => [key.slice(2), value]),
    )
    world.theme(colors)

    invalidate()
  }

  const viewport = canvas.closest<HTMLElement>('.campus-viewport') ?? canvas
  const controls = new OrbitControls(camera, viewport)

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
    .filter((site): site is SiteItem => site !== undefined)

  let width = 0,
    height = 0,
    drawRatio = 0,
    margin = 0,
    fitZoom = 1,
    homeView = true,
    selected: WorldItem | null = null,
    ticket = 0

  function transform() {
    return {
      x: width / 2 - controls.target.dot(right) * camera.zoom,
      y: height / 2 + controls.target.dot(up) * camera.zoom,
    }
  }

  const readout = viewReadout(day, world, vehicles, stops, language, onState)

  function publish() {
    return readout({
      selected,
      viewId,
      homeView,
      night,
      following,
      zoomRatio: Math.round((camera.zoom / fitZoom) * 10) / 10,
    })
  }

  function choose(o: WorldItem | null, handoff = false) {
    if (selected === o) return

    if (o && stationsView.active) stationsView.closeStops()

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

  function cycle(step: number) {
    const available = vehicles.filter((o) => !o.pose?.hidden && !o.offPlate)

    if (!available.length) return

    const index = available.findIndex((item) => item === selected)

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

  let nextStop: ReturnType<typeof world.prepare> = null
  let updatingControls = false

  function draw(now: number) {
    ticket = 0
    if (!width || !height) return

    // Pick against the last displayed frame, then track that object's new pose.
    if (pendingHover) {
      hover = hit(...pendingHover)
      pendingHover = null
      canvas.classList.toggle('over', Boolean(hover))
    }

    const dt = Math.min(0.1, Math.max(0, (now - lastFrame) / 1000))

    const { x, y } = transform()
    const reuse = pan.reusable(now, x, y)

    lastFrame = Math.max(lastFrame, now)
    if (visible && !document.hidden && (!day.paused || day.shifting)) {
      day.tick(dt)
      // Keep fixed traffic ticks spread across the gesture. Only pose the
      // models when their new positions will actually reach the screen.
      if (reuse) world.advanceTraffic(day.elapsed, day.civilHours())
      else updateSimulation()

      invalidate()
    }

    if (!reuse) nextStop = world.prepare(day, hover)

    if (
      (selected && 'offPlate' in selected && selected.offPlate) ||
      (selected?.pose?.hidden && !selected.pose.walkingHome)
    ) {
      choose(null)
      nextStop = null
    }
    if (hover?.pose?.hidden || (hover && 'offPlate' in hover && hover.offPlate))
      pointerLeave()

    const k = cameraBlend(dt, reduced.matches)

    if (goal?.room)
      goal = roomFrame(goal.room, width, height, freeStage(), controls)

    const target =
      following && selected
        ? (selected.focus ?? selected.anchor)
        : goal && !goal.room
          ? [goal.x, goal.y]
          : null

    if (target) {
      const [x, y] = target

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

    updatingControls = true
    controls.update(dt)
    updatingControls = false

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

    paint(now, reuse)
  }

  function paint(now: number, reuse: boolean) {
    const { x, y } = transform()
    const zoom = camera.zoom
    const ratio = drawRatio
    const weather = day.weather()

    stationsView.positions(x, y, zoom)
    if (reuse) pan.shift(x, y)
    else
      pan.render(now, x, y, () => {
        const groundView = {
          width: width + 2 * margin,
          height: height + 2 * margin,
          ratio,
          x: x + margin,
          y: y + margin,
          zoom,
          ink,
          dusk: weather.shade,
        }

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
        ctx.clearRect(0, 0, groundView.width, groundView.height)
        paper.draw(ctx, groundView)
        drawGroundFog(ctx, grounds.outline, weather.fog, groundView)
        world.render(day, hover, weather, controls.target)
      })

    const { status, stopName, atStop, destination } = publish()

    drawViewOverlay({
      x,
      y,
      zoom,
      width,
      height,
      selected,
      hover,
      lang: language(),
      status,
      stopName,
      atStop,
      destination,
      nextStop,
    })
  }

  function invalidate() {
    if (!ticket) ticket = requestAnimationFrame(draw)
  }

  function aim(x: number, y: number, zoom: number) {
    pan.end()
    manual = false
    goal = {
      x,
      y,
      zoom: Math.max(controls.minZoom, Math.min(controls.maxZoom, zoom)),
    }
    invalidate()
  }

  function setCamera(x: number, y: number, zoom: number) {
    controls.target.copy(right).multiplyScalar(x).addScaledVector(up, -y)
    camera.position.copy(controls.target).addScaledVector(direction, 4000)
    camera.zoom = Math.max(controls.minZoom, Math.min(controls.maxZoom, zoom))
    camera.updateProjectionMatrix()
    controls.update()
  }

  function home(instant = false) {
    if (stationsView.active) stationsView.closeStops()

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

  function locate(id: string, select = true) {
    if (stationsView.active) stationsView.closeStops()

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
        ('sport' in o.place && o.place.sport) ||
        ('venueId' in o.place && o.place.venueId)
          ? Math.min(width / 27, height / 20, 52)
          : Math.min(width / 85, height / (85 * 0.74), fitZoom * 18)

      aim(...o.anchor, zoom)
    } else if (o.box) {
      const target = landmarkFrame(o.box, width, height)

      aim(target.x, target.y, target.zoom)
    }
  }

  function zoomBy(factor: number) {
    homeView = false
    aim(
      goal?.x ?? controls.target.dot(right),
      goal?.y ?? -controls.target.dot(up),
      (goal?.zoom ?? camera.zoom) * factor,
    )
  }

  function freeStage() {
    const card = viewport.parentElement
      ?.querySelector('#card:not([hidden])')
      ?.getBoundingClientRect()

    if (!card?.width || !card.height) return { width, height }

    const rect = stageRect()

    // Narrow layouts dock the card below the map, wide layouts on its right.
    if (card.top - rect.top > card.left - rect.left)
      return { width, height: Math.max(1, card.top - rect.top - 8) }

    return { width: Math.max(1, card.left - rect.left - 8), height }
  }

  function measureFollowSpace() {
    if (!following) return

    const space = freeStage()

    followLift = (height - space.height) / 2
    followShift = space.width < width / 2 ? (width - space.width) / 2 : 0
    invalidate()
  }

  function inspect(target?: string) {
    const room = inspectBounds(selected, target, projection, publish)

    if (!room) return

    manual = false
    goal = { room }
    invalidate()
  }

  function resize() {
    const r = stageRect()

    if (!r.width || !r.height) return

    const screenRatio = window.devicePixelRatio || 1
    const pixelRatio = Math.min(screenRatio, 2)

    if (width === r.width && height === r.height && drawRatio === pixelRatio)
      return

    const first = width === 0

    width = r.width
    height = r.height
    drawRatio = pixelRatio
    measureFollowSpace()

    margin =
      navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches
        ? Math.min(72, Math.ceil(width / 6))
        : 0

    const surfaceWidth = width + 2 * margin
    const surfaceHeight = height + 2 * margin

    pan.resize(width, height, screenRatio, margin)
    world.resize(surfaceWidth, surfaceHeight, pixelRatio)
    land.width = Math.round(surfaceWidth * pixelRatio)
    land.height = Math.round(surfaceHeight * pixelRatio)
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
      if (goal && !goal.room) setCamera(goal.x, goal.y, goal.zoom)

      goal = null
    } else if (stationsView.active && !manual) stationsView.frameStops()
    else if (homeView) home(true)
    else invalidate()
  }

  function stageRect() {
    return viewport.getBoundingClientRect()
  }

  function hit(clientX: number, clientY: number) {
    const rect = stageRect()

    const px = clientX - rect.left,
      py = clientY - rect.top

    return world.hit(px, py, width, height)
  }

  function pointerLeave() {
    pendingHover = null
    hover = null
    canvas.classList.remove('over')
    invalidate()
  }

  const moved = () => {
    manual = !following
    homeView = false
    goal = null
  }

  controls.addEventListener('change', () => {
    // Mobile Safari can deliver touch moves while holding animation frames.
    if (pan.active && !updatingControls) {
      const { x, y } = transform()

      pan.shift(x, y)
    }

    invalidate()
  })

  const stationsView = viewStations({
    world,
    model,
    vehicles,
    projection,
    size: () => ({ width, height }),
    aim,
    clearSelection: () => {
      choose(null)
      homeView = false
      following = false
    },
    resetGoal: () => {
      goal = null
    },
    onStopPositions,
    onCloseStops,
  })

  const removeKeyboard = viewKeyboard({
    canvas,
    controls,
    markers,
    chooseCenter: () => choose(world.hit(width / 2, height / 2, width, height)),
    startPan: () => {
      following = false
      moved()
    },
    onPan: publish,
    escape: () =>
      stationsView.active ? stationsView.closeStops() : choose(null),
    cycle,
    toggleFollow,
    togglePause,
    cycleDay,
    skip,
    zoomBy,
    home,
    locate,
  })

  const removePointer = viewPointer(viewport, {
    moved,
    endDrag: () => {
      pan.end()
      invalidate()
    },
    drag: (touch) => {
      if (touch) pan.start()

      following = false
      moved()
      publish()
    },
    pick: (x, y) => {
      pendingHover = null
      choose(hit(x, y))
    },
    hover: (x, y) => {
      pendingHover = [x, y]
      invalidate()
    },
    pointerLeave,
  })

  const observer = new ResizeObserver(resize)
  const cardObserver = new ResizeObserver(measureFollowSpace)
  const card = viewport.parentElement?.querySelector('#card')

  if (card) cardObserver.observe(card)

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    resume()
  })

  function restoreCanvas() {
    pan.end()
    invalidate()
  }

  visibility.observe(viewport)
  canvas.addEventListener('webglcontextrestored', restoreCanvas)
  document.addEventListener('visibilitychange', resume)
  world.update(0)
  observer.observe(viewport)
  updateInk()
  resize()

  return {
    home,
    locate,
    showStops: stationsView.showStops,
    inspect,
    showFloor(shown: number) {
      if (!selected || !('section' in selected) || !selected.section) return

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
    setLocale(locale: Locale) {
      world.setSignLocale(locale)
      invalidate()
    },
    clearSelection() {
      choose(null)
    },
    invalidate,
    dispose() {
      canvas.removeEventListener('webglcontextrestored', restoreCanvas)
      world.dispose()
      observer.disconnect()
      cardObserver.disconnect()
      controls.dispose()
      cancelAnimationFrame(ticket)
      visibility.disconnect()
      document.removeEventListener('visibilitychange', resume)
      removeKeyboard()
      removePointer()
    },
  }
}
