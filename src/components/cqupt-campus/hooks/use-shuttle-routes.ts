import { computed, ref, shallowRef, type ShallowRef } from 'vue'
import type {
  Station,
  StationPin,
  ShuttleSection,
  CampusFigure,
  Words,
} from '../page-types'

export function useShuttleRoutes(
  figure: ShallowRef<CampusFigure | null>,
  words: Words,
) {
  const shuttleLines = shallowRef<Station[][]>([])
  const shuttleSections = shallowRef(new Map<number, ShuttleSection[]>())
  const routeNumber = ref(0)
  const routeSection = ref(0)
  const routeInbound = ref(false)
  const stationId = ref<number | ''>('')
  const stationPins = shallowRef<StationPin[]>([])

  function setServices(
    lines: Station[][],
    actors: { id: string; lineNumber?: number; stations?: Station[] }[],
  ) {
    const services = new Map<number, ShuttleSection[]>()

    for (const { id, lineNumber, stations } of actors) {
      if (!lineNumber || !stations) continue

      const line = services.get(lineNumber) ?? []

      if (line.some((bus) => bus.stations === stations)) continue

      line.push({ id, lineNumber, stations })
      services.set(lineNumber, line)
    }

    shuttleLines.value = lines
    shuttleSections.value = services
  }

  const routeStations = computed(() => {
    const stops = shuttleLines.value[routeNumber.value - 1] ?? []

    return routeInbound.value ? [...stops].reverse() : stops
  })

  const sectionsOnLine = computed(
    () => shuttleSections.value.get(routeNumber.value) ?? [],
  )

  const activeSection = computed(() => sectionsOnLine.value[routeSection.value])

  function sectionLabel(section: ShuttleSection) {
    const stops = routeInbound.value
      ? [...section.stations].reverse()
      : section.stations

    return stops.map((s) => words(s.name, s.english)).join(' → ')
  }

  const visibleStops = computed(() => {
    const pins = new Map(stationPins.value.map((p) => [p.id, p]))

    return routeStations.value.flatMap((station, i) => {
      const pin = pins.get(station.id)

      return pin ? [{ ...pin, station, number: i + 1 }] : []
    })
  })

  function showLine(
    number: number | string,
    inbound = false,
    stations?: Station[],
  ) {
    routeNumber.value = Number(number)
    routeInbound.value = inbound
    routeSection.value = Math.max(
      0,
      sectionsOnLine.value.findIndex(
        (s) =>
          s.stations.length === stations?.length &&
          s.stations.every((stop, i) => stop.id === stations[i].id),
      ),
    )
    showStop('')
  }

  function reverseLine() {
    routeInbound.value = !routeInbound.value
    showStop(stationId.value)
  }

  function leaderStyle(p: StationPin) {
    const dx = p.left - p.x,
      dy = p.top - p.y

    return {
      left: p.x + 'px',
      top: p.y + 'px',
      width: Math.hypot(dx, dy) + 'px',
      transform: 'rotate(' + Math.atan2(dy, dx) + 'rad)',
    }
  }

  function showStop(id: string | number) {
    stationId.value = id === '' ? '' : Number(id)
    figure.value?.showStops(
      routeStations.value,
      stationId.value || undefined,
      routeNumber.value,
      routeInbound.value,
      activeSection.value?.id,
    )
  }

  function leaveLine(toggle?: HTMLButtonElement | null) {
    figure.value?.showStops([])
    toggle?.focus()
  }

  return {
    shuttleLines,
    setServices,
    stationPins,
    routeNumber,
    routeSection,
    routeStations,
    stationId,
    sectionsOnLine,
    activeSection,
    sectionLabel,
    visibleStops,
    showLine,
    reverseLine,
    showStop,
    leaveLine,
    leaderStyle,
  }
}
