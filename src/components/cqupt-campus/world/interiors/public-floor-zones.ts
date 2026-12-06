import { standingVisit } from '../../sim/activities/indoor-task'
import type {
  DrawFurniture,
  FloorZones,
  IndoorActor,
  LayoutContext,
  RoomLayout,
  ZoneDesign,
} from '../buildings/interior-layout-types'
import type { PlanPoint } from '../buildings/room-types'
import { furnishing, partition } from './administration-furnishings'

// Each rectangle includes its furniture, side aisles and an open threshold.
// Find the closest rectangle to the intended wing that stays in the footprint,
// away from the stair hole, entrance services and already furnished rooms.
export function publicFloorZones({
  bounds,
  fits,
  add,
  room,
  toWorld,
  h,
  reserved,
  players,
  kind,
  door,
}: Omit<LayoutContext, 'people'> & {
  h: number
  players: IndoorActor[]
  kind: string
  door: PlanPoint
}): FloorZones {
  const width = bounds.maxX - bounds.minX,
    depth = bounds.maxY - bounds.minY

  const entrance: PlanPoint = [
    (door[0] - bounds.minX) / width,
    (door[1] - bounds.minY) / depth,
  ]

  function zone(
    anchor: PlanPoint,
    w: number,
    d: number,
    design: ZoneDesign,
    enclosure?: string,
    sign = 1,
  ) {
    const cx = bounds.minX + anchor[0] * width,
      cy = bounds.minY + anchor[1] * depth

    const candidates = []

    for (
      let y = bounds.minY + d / 2 + 0.42;
      y <= bounds.maxY - d / 2 - 0.35;
      y += 0.95
    )
      for (
        let x = bounds.minX + w / 2 + 0.42;
        x <= bounds.maxX - w / 2 - 0.35;
        x += 0.95
      )
        candidates.push({ x, y, distance: (x - cx) ** 2 + (y - cy) ** 2 })

    candidates.sort((a, b) => a.distance - b.distance)

    const spot = candidates.find(({ x, y }) =>
      fits(x, y, w + 0.45, d + 0.45, 0.8),
    )

    if (!spot) return

    const { x, y } = spot

    function install(template: RoomLayout, u = 0, v = 0, rotation = 1) {
      add(template, x + sign * u, y + sign * v, sign * rotation)
    }

    function fitted(
      type: string,
      u = 0,
      v = 0,
      w = 5.4,
      d = 4.8,
      rotation = 1,
    ) {
      install(room(type, w, d), u, v, rotation)
    }

    function furniture(draw: DrawFurniture, u = 0, v = 0, rotation = 1) {
      install(furnishing(draw), u, v, rotation)
    }

    function walk(
      points: PlanPoint[],
      actions: string[],
      offset = 0,
      facings = [-Math.PI / 2, -Math.PI / 2],
    ) {
      const bearing = sign === 1 ? h : h + Math.PI

      players.push({
        ...standingVisit(
          points.map(([u, v]) => toWorld(x + sign * u, y + sign * v)),
          facings.map((a) => bearing + a),
          actions,
          offset,
        ),
        roomKind: kind,
        seatRank: 0.18,
      })
    }

    if (enclosure)
      furniture((piece) => partition(piece(enclosure), w - 0.2, d - 0.2))

    design({ fitted, furniture, walk })
    reserved.push({ x, y, w: w + 1.05, d: d + 1.05 })

    return { x, y, w, d }
  }

  return { zone, entrance }
}
