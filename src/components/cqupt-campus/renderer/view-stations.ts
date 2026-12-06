import { bounds } from '../kernel/model'
import { shuttleItinerary } from '../sim/traffic/shuttle-lines'
import { landmarkFrame, stationPins } from './navigation'
import type { Bounds } from '../kernel/footprint'
import type { Coordinate } from '../kernel/geo-types'
import type { CampusModel } from '../kernel/model-types'
import type { Station, StationPin } from '../page-types'
import type { CampusWorld, MobileItem, Projection } from './scene-types'

interface Options {
  world: CampusWorld
  model: CampusModel
  vehicles: MobileItem[]
  projection: Projection
  size: () => { width: number; height: number }
  aim: (x: number, y: number, zoom: number) => void
  clearSelection: () => void
  resetGoal: () => void
  onStopPositions: (pins: StationPin[]) => void
  onCloseStops?: () => void
}

export function viewStations({
  world,
  model,
  vehicles,
  projection,
  size,
  aim,
  clearSelection,
  resetGoal,
  onStopPositions,
  onCloseStops,
}: Options) {
  type Anchor = { id: number; anchor: Coordinate }

  let stationAnchors: Anchor[] = []

  let displayedStations: Station[] | null = null,
    displayedBerths: Map<number, Coordinate> | undefined,
    lineBounds: Bounds | undefined

  let stationFocus: Anchor | undefined,
    stationFrame: { x: number; y: number; zoom: number } | null = null

  function closeStops() {
    if (stationAnchors.length) {
      resetGoal()
      world.showShuttleRoute([])
    }

    displayedStations = null
    stationAnchors = []
    stationFrame = null
    onStopPositions([])
    onCloseStops?.()
  }

  function showStops(
    stations: Station[],
    focusId?: number,
    lineNumber?: number,
    inbound = false,
    busId?: string,
  ) {
    if (!stations.length) return closeStops()

    clearSelection()
    stationFrame = null

    const services = vehicles.filter(
      ({ place }) => place.lineNumber === lineNumber && place.boardingStops,
    )

    const selectedService =
      services.find(({ place }) => place.id === busId) ?? services[0]

    const berths = selectedService?.place.boardingStops?.[Number(inbound)]
    const routeChanged = displayedStations !== stations

    if (routeChanged || displayedBerths !== berths) {
      displayedStations = stations
      displayedBerths = berths

      const paths = shuttleItinerary(stations, model.shuttleLinks ?? [])
      const kerbs = new Map<number, Coordinate>()

      for (const { place } of services)
        for (const [id, point] of place.boardingStops?.[Number(inbound)] ?? [])
          kerbs.set(id, point)

      const onMap = (point: readonly number[]) =>
        projection.project(point, model.elevation(point[0], point[1]))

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
    if (!lineBounds) return

    const { width, height } = size()

    if (stationFocus) {
      aim(...stationFocus.anchor, Math.min(width / 100, height / 75))

      return
    }

    const frame = landmarkFrame(lineBounds, width - 72, height - 48)

    aim(frame.x, frame.y, frame.zoom)
  }

  function positions(x: number, y: number, zoom: number) {
    const { width, height } = size()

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
  }

  return {
    get active() {
      return stationAnchors.length > 0
    },
    showStops,
    closeStops,
    frameStops,
    positions,
  }
}
