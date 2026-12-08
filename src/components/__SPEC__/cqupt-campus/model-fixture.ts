import { bounds } from '@/components/cqupt-campus/kernel/footprint'
import type {
  CampusField,
  CampusModel,
} from '@/components/cqupt-campus/kernel/model-types'
import { roadsideGround } from './visit-fixture'

export function fieldFixture(properties: Partial<CampusField>): CampusField {
  const [x, y] = properties.center ?? [0, 0]
  const base = roadsideGround(properties.name ?? 'Field', x, y)

  if (!properties.frame) return { ...base, ...properties }

  const box = bounds(properties.frame)

  return {
    ...base,
    box,
    center: [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2],
    rings: [[...properties.frame, properties.frame[0]]],
    ...properties,
  }
}

export function campusFixture(properties: Partial<CampusModel>): CampusModel {
  return {
    roads: [],
    buildings: [],
    fields: [],
    boundary: [],
    studentSample: 0,
    plazas: [],
    monuments: [],
    shuttleLines: [],
    shuttleLinks: [],
    shuttleSections: [],
    samples: [[0]],
    elevation: () => 0,
    terrainCells: () => [],
    ...properties,
  }
}
