import { computed, watch } from 'vue'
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
  const { active, state, status } = scene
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

    const selected = card.value

    return [
      state.value.paused && control('paused'),
      selected ? selected.title : control('nothing selected'),
      selected?.status,
    ]
      .filter(Boolean)
      .join(' · ')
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
