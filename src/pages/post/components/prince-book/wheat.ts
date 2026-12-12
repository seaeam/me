import { randomSource } from '@/components/terrain-landscape/scene'
import type { Ink } from './prints'

export function wheatBase(x: number, h: number, depth: number) {
  return h * (0.93 + 0.064 * depth - 0.091 * (2 * x - 1) ** 2)
}

export function wheat(
  c: Ink,
  w: number,
  h: number,
  seed: number,
  night: boolean,
) {
  const rand = randomSource(seed)

  for (let i = 0; i < 130; i++) {
    const x = (0.12 + 0.85 * rand()) * w
    const base = wheatBase(x / w, h, rand())

    const tip =
      h *
      (0.23 +
        rand() * 0.49 +
        0.15 * Math.sin(x * 0.016) +
        0.19 * Math.pow((x / w - 0.5) * 2, 2))

    const lean = -(base - tip) * (0.08 + 0.24 * rand())

    const color = night
      ? ['#8d6549', '#c18041', '#ffdc89', '#dda658']
      : ['#bf9550', '#986935', '#efbe5d', '#ffe29b']

    c.strokeStyle = color[i % 4]
    c.lineWidth = 0.8 + rand() * 2.1
    c.beginPath()
    c.moveTo(x, base)
    c.quadraticCurveTo(x - 2, base - 27, x + 15 + rand() * 15, base - 54)
    c.moveTo(x, base)
    c.quadraticCurveTo(x + 3, (base + tip) * 0.5, x + lean, tip)
    c.stroke()
    c.save()
    c.translate(x + lean, tip)
    c.rotate(-0.31 - rand() * 0.39)

    const scale = 0.44 + rand() * 0.91

    c.scale(scale, scale)
    for (let j = 0; j < 10; j++) {
      const y = -j * 4

      c.scale(-1, 1)
      c.fillStyle = color[i % 4]
      c.lineWidth = 0.92
      c.beginPath()
      c.moveTo(0, y)
      c.quadraticCurveTo(9, y - 3, 7, y - 13)
      c.quadraticCurveTo(0, y - 11, 0, y)
      c.fill()
      c.moveTo(7, y - 13)
      c.lineTo(9, y - 24)
      c.stroke()
    }

    c.restore()
  }
}
