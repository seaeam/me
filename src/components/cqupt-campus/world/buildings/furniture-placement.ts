import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import type { PlanPoint, ToWorld } from './room-types'

type FurnitureParts = Iterable<readonly [name: string, part: Part]>

interface Placement {
  parts: FurnitureParts
  middle: PlanPoint
  angle: number
}

export function furniturePlacement(
  toWorld: ToWorld,
  heading: number,
  base: number,
) {
  const placements: Placement[] = []

  function addParts(
    parts: FurnitureParts,
    x: number,
    y: number,
    angle = heading,
  ) {
    placements.push({ parts, middle: toWorld(x, y), angle })
  }

  function assemble() {
    const combined = new Map<string, Part>()

    for (const { parts, middle, angle } of placements) {
      for (const [name, part] of parts) {
        let batch = combined.get(name)

        if (!batch) {
          batch = new Part()
          combined.set(name, batch)
        }

        batch.put(part, ...middle, angle, base)
      }
    }

    placements.length = 0

    return combined
  }

  return { addParts, assemble }
}
