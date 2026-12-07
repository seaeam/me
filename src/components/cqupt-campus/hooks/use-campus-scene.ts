import { nextTick, onScopeDispose, ref, shallowRef, watch } from 'vue'
import type {
  CampusPlace,
  CampusSnapshot,
  MapStatus,
  CampusFigure,
  StationPin,
} from '../page-types'
import type { CampusLocale } from './use-campus-locale'
import { useShuttleRoutes } from './use-shuttle-routes'
import type { MapIndex } from '../renderer/scene-data'
import { startCampusWorker } from '../renderer/worker-client'
import { worldSeed } from '../kernel/world-seed'
import { parseCampusCollection } from '../kernel/geo-types'
import { configure } from '@/pages/post/components/factory-yard/platform'
import {
  palette,
  present,
} from '@/pages/post/components/factory-yard/presentation'
import canopy from '../data/cover.txt?raw'

export function useCampusScene(
  query: URLSearchParams,
  { words, lang }: CampusLocale,
) {
  const seed = worldSeed(query.get('seed'))

  if (query.get('seed') !== seed) {
    const url = new URL(location.href)

    url.searchParams.set('seed', seed)
    history.replaceState(history.state, '', url)
  }

  const canvas = ref<HTMLCanvasElement | null>(null)
  const land = ref<HTMLCanvasElement | null>(null)
  const surfaceVersion = ref(0)
  let transferred = false

  const status = ref<MapStatus>('loading')
  const active = shallowRef<CampusPlace | null>(null)
  const featured = shallowRef<CampusPlace[]>([])

  const state = shallowRef<CampusSnapshot>({
    clock: '10:00',
    weekday: 4,
    dayType: 'workday',
    paused: false,
    night: false,
    following: false,
  })

  const figure = shallowRef<CampusFigure | null>(null)
  const loading = new AbortController()

  const routes = useShuttleRoutes(figure, words)
  const { stationPins, routeNumber } = routes

  watch(lang, (locale) => figure.value?.setLocale(locale))

  async function readGeometry(file: string) {
    const response = await fetch('/media/cqupt-campus/' + file + '.geojson', {
      signal: loading.signal,
    })

    if (!response.ok) throw new Error('Map unavailable')

    const data: unknown = await response.json()

    return parseCampusCollection(data)
  }

  async function freshSurfaces() {
    surfaceVersion.value++
    await nextTick()
    transferred = false
  }

  async function load() {
    status.value = 'loading'
    if (transferred) await freshSurfaces()

    try {
      const [osm, atlas] = await Promise.all([
        readGeometry('campus'),
        readGeometry('atlas'),
      ])

      if (loading.signal.aborted || !canvas.value || !land.value) return

      const source = { osm, atlas, seed }

      const events = {
        language: () => lang.value,
        onStopPositions: (pins: StationPin[]) => {
          stationPins.value = pins
        },
        onCloseStops: () => {
          routeNumber.value = 0
        },
        onState: (value: CampusSnapshot) => {
          state.value = value
        },
        onSelect: (place: CampusPlace | null) => {
          active.value = place
        },
        onIndex: (index: MapIndex) => {
          featured.value = index.featured
          routes.setServices(index.lines, index.services)
        },
        onError: () => {
          figure.value = null
          status.value = 'failed'
        },
      }

      if (!osm.features.length && !atlas.features.length) {
        status.value = 'empty'

        return
      }

      if (
        typeof Worker !== 'undefined' &&
        typeof canvas.value.transferControlToOffscreen === 'function' &&
        (navigator.maxTouchPoints > 0 ||
          matchMedia('(pointer: coarse)').matches)
      ) {
        transferred = true
        try {
          figure.value = await startCampusWorker(
            canvas.value,
            land.value,
            source,
            events,
            loading.signal,
          )
          status.value = figure.value ? 'ready' : 'empty'

          return
        } catch {
          if (loading.signal.aborted) return

          // Some touch browsers support offscreen 2D but lack worker WebGL.
          // A transferred canvas cannot be reclaimed by the document.
          await freshSurfaces()
        }
      }

      const surface = canvas.value,
        landscape = land.value

      if (loading.signal.aborted || !surface?.parentElement || !landscape)
        return

      const { sceneData } = await import('../renderer/scene-data')

      if (loading.signal.aborted) return

      const scene = sceneData(source)

      if (!scene) {
        status.value = 'empty'

        return
      }

      events.onIndex(scene.index)
      configure({
        stage: surface.parentElement,
        canvas: surface,
        locale: lang.value,
        colors: palette(),
        textureCanvas: () => document.createElement('canvas'),
        present,
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
      })

      const { mountCampus } = await import('../renderer/view')

      if (loading.signal.aborted) return

      figure.value = mountCampus(
        surface,
        landscape,
        scene.model,
        canopy.trim().split('\n'),
        {
          ...events,
          actors: scene.actors,
        },
      )
      status.value = 'ready'
    } catch (error) {
      if (!loading.signal.aborted) {
        console.error('Campus scene could not load', error)
        status.value = /webgl/i.test(
          error instanceof Error ? error.message : '',
        )
          ? 'graphics'
          : 'failed'
      }
    }
  }

  onScopeDispose(() => {
    loading.abort()
    figure.value?.dispose()
  })

  return {
    canvas,
    land,
    surfaceVersion,
    status,
    active,
    state,
    figure,
    featured,
    routes,
    load,
    signal: loading.signal,
  }
}

export type CampusScene = ReturnType<typeof useCampusScene>
