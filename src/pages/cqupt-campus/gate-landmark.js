import { Box3 } from 'three'
import { bounds } from './model'

export function gateLandmark(place, group, base, project) {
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
