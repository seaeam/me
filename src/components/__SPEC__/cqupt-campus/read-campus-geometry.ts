import { readFileSync } from 'node:fs'
import { parseCampusCollection } from '@/components/cqupt-campus/kernel/geo-types'
import { makeCampus } from '@/components/cqupt-campus/kernel/model'

export function readCampusGeometry(name: 'campus' | 'atlas') {
  const file = 'public/media/cqupt-campus/' + name + '.geojson'
  const geometry: unknown = JSON.parse(readFileSync(file, 'utf8'))

  return parseCampusCollection(geometry)
}

export function loadCampusModel(seed?: string) {
  return makeCampus(
    readCampusGeometry('campus'),
    readFileSync('src/components/cqupt-campus/data/terrain.csv', 'utf8'),
    readCampusGeometry('atlas'),
    seed,
  )
}
