import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import type {
  CampusPlace,
  CampusSnapshot,
  MapStatus,
  CampusFigure,
  StationPin,
} from '../page-types'
import type { CampusLocale } from './use-campus-locale'
import { useShuttleRoutes } from './use-shuttle-routes'
import { labels } from '../data/landmarks'
import { worldSeed } from '../kernel/world-seed'
import { makeCampus } from '../kernel/model'
import { parseCampusCollection } from '../kernel/geo-types'
import { makeTraffic } from '../sim/simulation'
import { configure } from '@/pages/post/components/factory-yard/platform'
import {
  palette,
  present,
} from '@/pages/post/components/factory-yard/presentation'
import terrain from '../data/terrain.csv?raw'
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

  async function load() {
    status.value = 'loading'

    const surface = canvas.value,
      landscape = land.value

    if (!surface?.parentElement || !landscape) return

    try {
      const [osm, atlas] = await Promise.all([
        readGeometry('campus'),
        readGeometry('atlas'),
      ])

      if (loading.signal.aborted) return
      if (!osm.features.length && !atlas.features.length) {
        status.value = 'empty'

        return
      }

      const model = makeCampus(osm, terrain, atlas, seed)

      const plazas: CampusPlace[] = model.plazas

      const places: CampusPlace[] = [
        ...model.buildings,
        ...model.fields,
        ...model.monuments,
        ...plazas.filter((p) => p.name),
      ]

      if (!places.length) {
        status.value = 'empty'

        return
      }

      featured.value = labels.flatMap((name) => {
        const place = places.find((p) => p.name === name)

        return place ? [place] : []
      })

      const actors = makeTraffic(model)

      routes.setServices(model.shuttleLines, actors)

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
        model,
        canopy.trim().split('\n'),
        {
          language: () => lang.value,
          actors,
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
