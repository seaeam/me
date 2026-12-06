import type { CampusBuilding, CampusPlaza, CampusRelief } from './model-types'
import { terrainTerrace } from './terrain-terrace'
import { surveyFoundation } from './foundation-survey'

// From the left of the sign wall towards the adjoining administration wing.
export const doorFraction = 0.625

// The photographed glazed entrance opens onto paving. The coarse hillside DEM
// has a hollow here. Bring the forecourt to the sill and rejoin the hillside
// within the grounds, keeping both bordering streets at their existing grade.
export function libraryCourtyard(
  relief: CampusRelief,
  place: CampusBuilding,
  courtyard: CampusPlaza,
) {
  const level = surveyFoundation(place, relief.elevation).base - 0.24

  return { ...terrainTerrace(relief, courtyard, level), courtyard }
}
