import type { Object3D } from 'three'
import { joint } from './actor-rig'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { FRONT } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'
import { doorAlong } from '../sim/traffic/shuttle-stop'

const halfDoor = 0.65

export function shuttleBody(
  p: Part,
  length: number,
  side: number,
  floor: number,
  height: number,
) {
  const right = FRONT(-length, side, floor + height)
  const leaves = []

  p.box(-length, -side, floor, length, side * 2, 0.13)
  p.box(-length, -side, floor, length, 0.07, height)
  p.box(-length, -side, floor, 0.08, side * 2, height)
  p.box(-0.08, -side, floor, 0.08, side * 2, height)
  p.box(-length, -side, floor + height - 0.12, length, side * 2, 0.12)

  let start = 0

  function panel(end: number) {
    p.box(start - length, side - 0.08, floor, end - start, 0.08, height)
    p.draw(right, [start, 1.75, end, 1.75])

    const count = Math.round((end - start) / 1.75)

    for (let i = 0; i < count; i++) {
      const span = (end - start) / count,
        u = start + i * span + 0.15

      p.fill2(right, u, 0.35, span - 0.3, 1.05, 'window')
      p.rect2(right, u, 0.35, span - 0.3, 1.05, 'line')
    }
  }

  for (const [name, offset] of [
    ['rear', doorAlong.rear],
    ['front', doorAlong.front],
  ] as const) {
    const middle = length / 2 + offset

    panel(middle - halfDoor)
    p.box(
      middle - halfDoor - length,
      side - 0.08,
      floor + height - 0.34,
      2 * halfDoor,
      0.08,
      0.34,
    )
    for (const sign of [-1, 1]) {
      const x = middle - length + Math.min(0, sign) * halfDoor
      const leaf = new Part()

      leaf.box(x, side - 0.05, floor + 0.13, halfDoor, 0.07, height - 0.47)
      leaf.fill2(
        right,
        x + length + 0.05,
        0.45,
        halfDoor - 0.1,
        1.0,
        'glass',
        0.05,
      )
      leaves.push(leaf.build(name + '-door-' + sign))
    }

    start = middle + halfDoor
  }

  panel(length)

  return leaves
}

export function setShuttleDoors(group: Object3D, opening: number) {
  if (group.userData.doorOpening === opening) return

  group.userData.doorOpening = opening
  for (const name of ['front', 'rear']) {
    for (const sign of [-1, 1]) {
      const leaf = joint(group, name + '-door-' + sign)

      leaf.position.x = sign * halfDoor * opening
      leaf.position.z = 0.08 * opening
    }
  }
}
