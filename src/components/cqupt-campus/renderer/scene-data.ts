import { labels } from '../data/landmarks'
import terrain from '../data/terrain.csv?raw'
import { makeCampus } from '../kernel/model'
import type { CampusFeatureCollection } from '../kernel/geo-types'
import type { CampusPlace, Station } from '../page-types'
import { makeTraffic } from '../sim/simulation'

export interface SceneSource {
  osm: CampusFeatureCollection
  atlas: CampusFeatureCollection
  seed: string
}

export interface MapIndex {
  featured: CampusPlace[]
  lines: Station[][]
  services: { id: string; lineNumber?: number; stations?: Station[] }[]
}

export function sceneData({ osm, atlas, seed }: SceneSource) {
  const model = makeCampus(osm, terrain, atlas, seed)

  const places: CampusPlace[] = [
    ...model.buildings,
    ...model.fields,
    ...model.monuments,
    ...model.plazas.filter((p) => p.name),
  ]

  if (!places.length) return null

  const featured = labels.flatMap((name) => {
    const place = places.find((p) => p.name === name)

    return place ? [place] : []
  })

  const actors = makeTraffic(model)

  const services = actors
    .filter((a) => a.lineNumber && a.stations)
    .map(({ id, lineNumber, stations }) => ({ id, lineNumber, stations }))

  return {
    model,
    actors,
    index: { featured, lines: model.shuttleLines, services },
  }
}
