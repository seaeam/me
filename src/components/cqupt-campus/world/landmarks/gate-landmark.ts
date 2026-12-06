import type { CampusMonument } from '../../kernel/model-types'
import type { makeProjection } from '../../kernel/projection'
import type { Group } from 'three'
import { Box3 } from 'three'
import { bounds } from '../../kernel/model'

export type Project = ReturnType<typeof makeProjection>['project']

export function gateLandmark(
  place: CampusMonument,
  group: Group,
  base: number,
  project: Project,
) {
  const { min, max } = new Box3().setFromObject(group)

  const points = [min.x, max.x].flatMap((x) =>
    [min.z, max.z].flatMap((y) =>
      [min.y, max.y].map((h) => project([x, y], h)),
    ),
  )

  return {
    place,
    group,
    base,
    top: max.y,
    box: bounds(points),
    anchor: project(place.center, max.y),
  }
}
