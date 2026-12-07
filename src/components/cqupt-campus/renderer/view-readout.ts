import {
  compass,
  kmh,
} from '@/pages/post/components/factory-yard/vendor/yard/kernel/road-readout'
import { placeName, serviceStopName } from '../data/landmarks'
import { venueActivity } from '../data/venues'
import { fieldActivity } from '../sim/activities/outdoor-games'
import { selectionStatus } from '../sim/simulation'
import { campusDayType, weekday } from '../sim/teaching-day'
import { serviceMarker } from '../sim/traffic/shuttle-stop'
import { vehicleLocation } from './navigation'
import type { CampusSnapshot, Locale, Station } from '../page-types'
import type {
  CampusWorld,
  MobileItem,
  SceneDay,
  WorldItem,
} from './scene-types'

interface ViewReadout {
  selected: WorldItem | null
  viewId: string
  homeView: boolean
  zoomRatio: number
  night: boolean
  following: boolean
}

export function viewReadout(
  day: SceneDay,
  world: CampusWorld,
  vehicles: MobileItem[],
  stops: Station[],
  language: () => Locale,
  onState: (snapshot: CampusSnapshot) => void,
) {
  let previousReadout = ''

  function selectedVenue(selected: WorldItem | null) {
    return selected && 'section' in selected && selected.section
      ? venueActivity(
          selected.place,
          day.elapsed,
          day.civilHours(),
          selected.section.shown,
        )
      : null
  }

  function publish({
    selected,
    viewId,
    homeView,
    zoomRatio,
    night,
    following,
  }: ViewReadout) {
    const venue = selectedVenue(selected)
    const building = selected && 'section' in selected ? selected : undefined
    const section = building?.section
    const p = selected?.pose
    const kind = selected?.place.kind
    const stop = serviceMarker(kind ?? '', p)
    const vehicle = vehicles.find((item) => item === selected)

    const snapshot: CampusSnapshot = {
      buildingId: selected?.building?.place.id,
      fieldActivity:
        selected && kind === 'sport'
          ? fieldActivity(selected.place, world.items)
          : undefined,
      clock: day.clock(),
      weekday: weekday(day.civilHours()),
      dayType: campusDayType(day.civilHours()),
      viewId,
      homeView,
      zoomRatio: zoomRatio,
      levels: building?.levels,
      floorMode: section?.shown,
      hasProgramme: Boolean(section?.programmeRooms?.[section.shown]),
      hasShop: Boolean(section?.shop),
      hasFoodCounter: Boolean(section?.foodCounter),
      hasTeachingRoom: Boolean(section?.teachingRoom),
      hasDrawingStudio: Boolean(section?.drawingStudio),
      computerLabs: Object.keys(section?.computerLabs ?? {}),
      meetingRooms: Object.keys(section?.meetingRooms ?? {}),
      visitorFloor: selected?.floor,
      venueAction: venue?.action,
      period: venue?.period,
      services: section?.services,
      night,
      weather: day.weather().word,
      paused: day.paused,
      following,
      status: selectionStatus(
        selected?.place,
        p?.activity ?? venue?.action,
        language(),
        p,
        section?.shown,
      ),
      ...(vehicle && vehicleLocation(p, vehicle.place.path, stops, language())),
      direction: p && Number.isFinite(p.h) && vehicle ? compass(p.h) : null,
      speed: p && Number.isFinite(p.speed) ? kmh(p.speed) : null,
      venue: p?.venue
        ? (language() === 'en' && p.venueEnglish) ||
          placeName({ name: p.venue }, language())
        : undefined,
      destination:
        language() === 'en'
          ? (p?.destinationEnglish ?? p?.destination)
          : p?.destination,
      lap: p?.lap,
      score: p?.score,
      teamScores: p?.teamScores,
      carrier: p?.carrier,
      stopName: serviceStopName(
        kind,
        stop?.number ?? undefined,
        language(),
        stop?.station ?? undefined,
      ),
      atStop: stop?.atStop,
      inbound: p?.inbound,
      riders: kind === 'shuttle' ? vehicle?.riders : null,
    }

    const key = JSON.stringify(snapshot)

    if (key !== previousReadout) {
      previousReadout = key
      onState(snapshot)
    }

    return snapshot
  }

  return publish
}
