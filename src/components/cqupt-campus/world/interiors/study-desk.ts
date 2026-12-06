import type { FurniturePart } from '../buildings/room-types'

export function desk(p: FurniturePart, x: number, y: number, z = 0) {
  p.box(x - 0.7, y - 0.44, z + 0.72, 1.4, 0.7, 0.08)
  for (const dx of [-0.65, 0.56])
    for (const dy of [-0.39, 0.17]) p.box(x + dx, y + dy, z, 0.09, 0.09, 0.72)

  p.box(x - 0.23, y + 0.58, z + 0.4, 0.46, 0.44, 0.07)
  p.box(x - 0.21, y + 0.94, z, 0.42, 0.08, 0.84)
  p.box(x - 0.21, y + 0.58, z, 0.42, 0.08, 0.4)
}
