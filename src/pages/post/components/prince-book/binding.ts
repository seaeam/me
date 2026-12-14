import { Path, Shape } from 'three'
import { coverSettled, ease } from './timing'

export const insertCount = 4

export function bindingPose(t: number) {
  const open = 0.075 * ease(t, 1.52, 1.94) + 0.925 * ease(t, 1.76, 2.99)

  const arrival = ease(t, 0.12, coverSettled)
  const spread = ease(t, 1.62, 2.21)

  const turns = [
    ease(t, 3.12, 3.9),
    ease(t, 3.8, 4.78),
    ease(t, 6.25, 7.84),
    ease(t, 9.38, 10.97),
  ]

  const inserts = Array.from({ length: insertCount }, (_, i) =>
    ease(t, 3.26 + i * 0.156, 4.07 + i * 0.167),
  )

  const framing = spread * (1 - ease(t, 3.88, 4.52))

  return { framing, arrival, open, turns, inserts }
}

// Board coordinates are measured from the joint, with the head at +Y.
export function board() {
  const s = new Shape()

  s.moveTo(0, -1.65)
  s.quadraticCurveTo(0.03, -1.92, -0.115, -2.12)
  s.quadraticCurveTo(0.1, -2, 0.43, -2)
  s.lineTo(2.57, -2)
  s.quadraticCurveTo(2.9, -2, 3.115, -2.12)
  s.quadraticCurveTo(2.97, -1.92, 3, -1.65)
  s.lineTo(3, 1.65)
  s.quadraticCurveTo(2.97, 1.92, 3.115, 2.12)
  s.quadraticCurveTo(2.9, 2, 2.57, 2)
  s.lineTo(0.43, 2)
  s.quadraticCurveTo(0.1, 2, -0.115, 2.12)
  s.quadraticCurveTo(0.03, 1.92, 0, 1.65)
  s.closePath()
  for (const side of [1, -1])
    for (const head of [1, -1]) {
      const x = (a: number) => 1.5 + side * (1.5 - a)
      const y = (a: number) => head * (2 - a)
      const hole = new Path()

      hole.moveTo(x(-0.036), y(-0.04))
      hole.quadraticCurveTo(x(0.14), y(0.014), x(0.18), y(0.18))
      hole.quadraticCurveTo(x(0.026), y(0.14), x(-0.036), y(-0.04))
      s.holes.push(hole)
    }

  return s
}

export function coverPose(time: number, open: number) {
  const motion = 1 - ease(open, 0, 0.45)
  const phase = 0.77 * time
  const x = 320 * Math.cos(phase)
  const y = 66 * Math.sin(phase)

  return {
    lift: 9 * motion * Math.sin(1.08 * time),
    x: x * Math.cos(0.32) + y * Math.sin(0.32),
    y: y * Math.cos(0.32) - x * Math.sin(0.32),
    near: y >= 0,
    motion,
  }
}
