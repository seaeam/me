import { readFileSync } from 'node:fs'
import { parseCampusCollection } from '@/components/cqupt-campus/kernel/geo-types'

export function readCampusGeometry(name: 'campus' | 'atlas') {
  const file = 'public/media/cqupt-campus/' + name + '.geojson'
  const geometry: unknown = JSON.parse(readFileSync(file, 'utf8'))

  return parseCampusCollection(geometry)
}
