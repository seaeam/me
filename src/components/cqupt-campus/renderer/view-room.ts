import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { bounds } from '../kernel/model'
import { displayFloor } from '../world/buildings/architecture'
import type { Bounds } from '../kernel/footprint'
import type { Coordinate } from '../kernel/geo-types'
import type { Projection, WorldItem } from './scene-types'

export function inspectBounds(
  selected: WorldItem | null,
  target: string | undefined,
  projection: Projection,
  publish: () => void,
) {
  if (!selected || !('section' in selected) || !selected.section) return

  const { section, base, place } = selected
  let outline = place.rings[0]

  let bottom = base

  if (target) {
    let level = 1

    const rooms: Partial<
      Record<
        string,
        { level: number; corners: Coordinate[] } | null | undefined
      >
    > = {
      programme: section.programmeRooms?.[section.shown],
      shop: section.shop,
      studio: section.drawingStudio,
      foodCounter: section.foodCounter,
    }

    const room =
      rooms[target] ??
      section.computerLabs?.[target] ??
      section.meetingRooms?.[target]

    if (room) {
      outline =
        target === 'shop' && place.name === '莘莘美食城'
          ? place.rings[0]
          : room.corners
      level = room.level
    } else {
      if (target !== 'kiosk' && target !== 'classroom') return

      const feature =
        target === 'kiosk' ? section.kioskBay : section.teachingRoom

      if (!feature) return

      outline = feature
      if (target === 'classroom') level = place.teachingLevel ?? 1
    }

    bottom += (level - 1) * section.storey
    displayFloor(selected, Math.floor(level))
    publish()
  }

  const highest = section.shown > 0 ? section.shown : section.floors.length
  const offset = section.floors[highest - 1].position.y
  const z = target === 'shop' ? bottom + 2.4 : base + offset + section.storey

  // Measure the visible stage in draw(), after the new floor's card has
  // laid out its rows and buttons. Narrow cards can gain or lose a row.
  return bounds(
    outline.flatMap((p) => [
      projection.project(p, bottom),
      projection.project(p, z),
    ]),
  )
}

export function roomFrame(
  b: Bounds,
  width: number,
  height: number,
  space: { width: number; height: number },
  controls: Pick<OrbitControls, 'minZoom' | 'maxZoom'>,
) {
  const { width: roomWidth, height: roomHeight } = space

  const zoom = Math.max(
    controls.minZoom,
    Math.min(
      controls.maxZoom,
      0.94 *
        Math.min(
          roomWidth / (b.maxX - b.minX + 8),
          roomHeight / (b.maxY - b.minY + 8),
        ),
    ),
  )

  return {
    x: (b.minX + b.maxX) / 2 + (width - roomWidth) / (2 * zoom),
    y: (b.minY + b.maxY) / 2 + (height - roomHeight) / (2 * zoom),
    zoom,
  }
}
