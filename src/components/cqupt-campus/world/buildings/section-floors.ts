interface FloorLayer {
  position: { y: number }
  visible: boolean
}

interface SectionBuilding {
  section?: {
    shown: number
    storey: number
    floors: FloorLayer[]
  } | null
}

export function displayFloor(building: SectionBuilding, shown: number) {
  const section = building.section

  if (
    !section ||
    !Number.isInteger(shown) ||
    shown < -1 ||
    shown > section.floors.length
  )
    return

  section.shown = shown

  const gap = shown === -1 ? Math.max(4, section.storey * 1.8) : 0

  section.floors.forEach((layer, index) => {
    layer.position.y = index * (section.storey + gap)
    layer.visible = shown <= 0 || index < shown
  })
}
