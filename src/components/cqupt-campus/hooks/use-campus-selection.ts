import { computed, watch } from 'vue'
import { placeName } from '../data/landmarks'
import {
  hallRoomSizes,
  balconyHalls,
  zhixingRooms,
  mingliRoomSizes,
} from '../world/interiors/residence-room'
import { present } from '@/pages/post/components/factory-yard/presentation'
import { floorProgramme, type FloorProgramme } from '../data/floor-programmes'
import { lookup } from '../data/page-lookups'
import { selectionCard } from '../data/selection-card'
import { useSelectionActions } from './use-selection-actions'
import type { CampusScene } from './use-campus-scene'
import type { CampusLocale } from './use-campus-locale'

export function useCampusSelection(scene: CampusScene, locale: CampusLocale) {
  const {
    active,
    state,
    status,
    featured,
    routes: { routeNumber, routeStations, stationId },
  } = scene

  const { words, floorLabel, lang, control } = locale

  const roomSizes = computed(() =>
    lookup<number[]>(hallRoomSizes, active.value?.name),
  )

  const balconyHall = computed(() => lookup(balconyHalls, active.value?.name))
  const zhixingRoom = computed(() => lookup(zhixingRooms, active.value?.name))

  const mingliRoom = computed(() =>
    lookup<number[]>(mingliRoomSizes, active.value?.name),
  )

  const selectedStops = computed(() => {
    const line = active.value?.fullLine ?? []

    return state.value.inbound ? [...line].reverse() : line
  })

  const programme = computed<FloorProgramme | undefined>(() =>
    state.value.hasProgramme
      ? floorProgramme(active.value?.name, state.value.floorMode)
      : undefined,
  )

  const actions = useSelectionActions(scene, locale, programme)

  const card = computed(
    () =>
      active.value &&
      selectionCard(active.value, state.value, {
        lang: lang.value,
        words,
        control,
        floorLabel,
        selectedStops: selectedStops.value,
        programme: programme.value,
        roomSizes: roomSizes.value,
        hasSampleRoom: Boolean(
          mingliRoom.value || balconyHall.value || zhixingRoom.value,
        ),
        actions: actions.value,
      }),
  )

  const readout = computed(() => {
    if (status.value !== 'ready')
      return {
        loading: words('加载中', 'loading'),
        empty: words('暂无地物', 'no mapped features'),
        failed: words('加载失败', 'load failed'),
        graphics: words('图形不可用', 'graphics unavailable'),
      }[status.value]

    const p = active.value
    const v = state.value
    const parts = []

    if (v.paused) parts.push(words('已暂停', 'paused'))
    if (routeNumber.value) {
      parts.push(
        words(routeNumber.value + ' 号线', 'line ' + routeNumber.value),
      )

      const stop = routeStations.value.find((s) => s.id === stationId.value)
      const end = routeStations.value.at(-1)

      if (stop) parts.push(words(stop.name, stop.english))
      if (end) parts.push(words('往' + end.name, 'towards ' + end.english))
    } else if (p) {
      parts.push(placeName(p, lang.value))
      if (v.following) parts.push(words('跟随中', 'following'))
      if (v.floorMode != null && v.floorMode > 0)
        parts.push(floorLabel(v.floorMode))

      if (card.value?.status) parts.push(card.value.status)
      if (p.kind === 'shuttle' && v.riders != null)
        parts.push(control(v.riders + ' on board'))
    } else {
      const site = featured.value.find((place) => place.id === v.viewId)

      parts.push(
        site
          ? placeName(site, lang.value)
          : v.homeView
            ? words('全校总览', 'campus overview')
            : words('自由视野', 'free view'),
      )
    }
    if (v.zoomRatio) parts.push(v.zoomRatio + '×')

    return parts.filter(Boolean).join(' · ')
  })

  watch(
    [card, () => state.value.following],
    () => {
      if (!document.getElementById('card')) return

      present('card', card.value)
      present('follow', state.value.following)
    },
    { flush: 'post' },
  )

  return {
    actions,
    card,
    readout,
    selectedStops,
    roomSizes,
    balconyHall,
    zhixingRoom,
    mingliRoom,
  }
}
