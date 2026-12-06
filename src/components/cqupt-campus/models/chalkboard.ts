import type { Object3D } from 'three'
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { Part } from '@/pages/post/components/factory-yard/vendor/yard/kernel/part'
import { W } from '@/pages/post/components/factory-yard/vendor/yard/kernel/iso'

// A short worked example grows stroke by stroke and disappears under the eraser.
// The local x axis points out from the board towards the seats.
export function chalkboard(
  layer: Object3D,
  [x, y, h, height]: [number, number, number, number],
  base: number,
) {
  const p = new Part()

  const marks = [
    [0, 0, 0.08, 0.12],
    [0, 0.12, 0.08, 0],
    [0.11, 0.12, 0.16, 0.16],
    [0.16, 0.16, 0.12, 0.09],
    [0.12, 0.09, 0.17, 0.09],
    [0.21, 0.08, 0.3, 0.08],
    [0.21, 0.04, 0.3, 0.04],
    [0.34, 0, 0.42, 0.12],
    [0.34, 0.12, 0.42, 0],
  ]

  for (const [u, v, s, t] of marks) p.seg('detail', W(0, u, v), W(0, s, t))

  const group = p.build('chalk-work')

  const forward = -0.392,
    side = 0.04

  group.position.set(
    x + forward * Math.cos(h) - side * Math.sin(h),
    base + height + 1.35,
    y + forward * Math.sin(h) + side * Math.cos(h),
  )
  group.rotation.y = -h
  layer.add(group)

  const lines = (group.children[0] as LineSegments2).geometry

  return (amount = 0) => {
    lines.instanceCount = Math.round(marks.length * amount)
    group.visible = lines.instanceCount > 0
  }
}
