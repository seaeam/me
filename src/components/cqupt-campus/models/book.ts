import type {
  FurniturePart,
  MovingProp,
  PointAtHeight,
  PropLayer,
} from '../world/buildings/room-types'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'

export function openBook(
  p: FurniturePart,
  x: number,
  y: number,
  z: number,
): PointAtHeight {
  p.box(x - 0.2, y - 0.135, z, 0.4, 0.27, 0.025, 'k')
  for (const dx of [-0.185, 0.008])
    p.box(x + dx, y - 0.125, z + 0.025, 0.177, 0.25, 0.015)

  return [x, y, z + 0.041]
}

// Read the spread, then turn one leaf. The right hand and the paper use
// this same angle even after pausing or jumping ahead in the campus clock.
export function pageAngle(time: number) {
  const k = Math.min(1, (time % 4.7) / 1.35)

  return Math.PI * k * k * (3 - 2 * k)
}

function paper(): MovingProp {
  return new Part().box(0, -0.118, 0, 0.177, 0.236, 0.003).build('turning-page')
}

let sheet: MovingProp | undefined

export function bookAtDesk(
  layer: PropLayer,
  [x, y, z]: PointAtHeight,
  h: number,
  base: number,
) {
  let page: MovingProp | undefined

  return (reading: boolean, time: number) => {
    if (!page && !reading) return
    if (!page) {
      sheet ??= paper()
      page = sheet.clone()
      page.position.set(x, base + z, y)
      page.rotation.y = Math.PI / 2 - h
      layer.add(page)
    }

    const angle = pageAngle(time)

    page.visible = reading && angle > 0 && angle < Math.PI
    page.rotation.z = angle
  }
}
